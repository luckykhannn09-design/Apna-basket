import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'APNA BASKET API',
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    fcmConfigured: Boolean(process.env.FCM_SERVER_KEY),
  });
});

// Safe payment gateway capability check (never leaks secrets)
app.get('/api/payments/config', (_req: Request, res: Response) => {
  const keyId = process.env.RAZORPAY_KEY_ID || null;
  const hasSecret = Boolean(process.env.RAZORPAY_KEY_SECRET);
  res.json({
    razorpayConfigured: Boolean(keyId && hasSecret),
    keyId: keyId && hasSecret ? keyId : null,
    upiVpa: process.env.APNA_UPI_VPA || 'apnabasket.purnia@upi',
    merchantName: 'APNA BASKET Purnia',
  });
});

// Real Razorpay order creation (server-side only)
const createRazorpaySchema = z.object({
  amountInRupees: z.number().positive().max(500000),
  receipt: z.string().min(1).max(60),
  customerName: z.string().min(1).max(120).optional(),
});

app.post('/api/payments/razorpay/create-order', async (req: Request, res: Response) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    res.status(503).json({
      configured: false,
      error:
        'Live Razorpay keys are not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets, or pay via UPI app / Cash on Delivery.',
    });
    return;
  }

  const parsed = createRazorpaySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment request payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const amountPaise = Math.round(parsed.data.amountInRupees * 100);
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const upstream = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: parsed.data.receipt,
        notes: {
          platform: 'APNA BASKET',
          city: 'Purnia, Bihar',
          customer: parsed.data.customerName || 'Customer',
        },
      }),
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      res.status(502).json({ error: data?.error?.description || 'Failed to create Razorpay order' });
      return;
    }

    res.json({
      configured: true,
      orderId: data.id,
      amount: data.amount,
      currency: data.currency,
      keyId,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Payment gateway error' });
  }
});

// Real Razorpay HMAC-SHA256 signature verification
const verifyRazorpaySchema = z.object({
  razorpay_order_id: z.string().min(1).max(128),
  razorpay_payment_id: z.string().min(1).max(128),
  razorpay_signature: z.string().min(1).max(256),
});

app.post('/api/payments/razorpay/verify', (req: Request, res: Response) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    res.status(503).json({ verified: false, error: 'RAZORPAY_KEY_SECRET is not configured on the server.' });
    return;
  }

  const parsed = verifyRazorpaySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ verified: false, error: 'Invalid verification payload.' });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(razorpay_signature, 'utf8');
  const isValid = expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isValid) {
    res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    return;
  }

  res.json({ verified: true, paymentId: razorpay_payment_id });
});

// High-priority Shopkeeper New Order Push Alert dispatch (FCM)
const notifySchema = z.object({
  orderId: z.string().min(1).max(128),
  orderCode: z.string().min(1).max(40),
  shopId: z.string().min(1).max(128),
  shopFcmToken: z.string().max(512).optional().nullable(),
  customerName: z.string().min(1).max(120),
  totalAmount: z.number().positive(),
  itemsSummary: z.string().min(1).max(400),
});

app.post('/api/orders/notify-shopkeeper', async (req: Request, res: Response) => {
  const parsed = notifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ dispatched: false, error: 'Invalid alert payload.' });
    return;
  }

  const { orderId, orderCode, shopId, shopFcmToken, customerName, totalAmount, itemsSummary } = parsed.data;
  const fcmServerKey = process.env.FCM_SERVER_KEY;

  if (!fcmServerKey || !shopFcmToken) {
    res.json({
      dispatched: false,
      mode: 'realtime_firestore_and_bell',
      message: fcmServerKey
        ? 'Shopkeeper device has not enabled push notifications yet. Live bell alert sent via Firestore.'
        : 'Real-time Firestore bell alert delivered. Add FCM_SERVER_KEY in Settings → Secrets for background/terminated device pushes.',
    });
    return;
  }

  try {
    const fcmRes = await fetch('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        Authorization: `key=${fcmServerKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: shopFcmToken,
        priority: 'high',
        notification: {
          title: `New Order #${orderCode} — ₹${totalAmount}`,
          body: `${customerName}: ${itemsSummary}`,
          sound: 'default',
          requireInteraction: true,
        },
        data: {
          orderId,
          orderCode,
          shopId,
          customerName,
          totalAmount: String(totalAmount),
          type: 'new_order',
        },
        android: {
          priority: 'high',
          notification: {
            sound: 'default',
            channel_id: 'apna_new_order_alerts',
          },
        },
      }),
    });

    const fcmData = await fcmRes.json().catch(() => ({}));
    res.json({
      dispatched: fcmRes.ok,
      mode: fcmRes.ok ? 'fcm_push' : 'realtime_firestore_and_bell',
      status: fcmRes.status,
      result: fcmData,
    });
  } catch (err) {
    res.status(502).json({
      dispatched: false,
      mode: 'realtime_firestore_and_bell',
      error: err instanceof Error ? err.message : 'FCM push dispatch failed',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`APNA BASKET server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
