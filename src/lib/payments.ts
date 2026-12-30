export interface PaymentGatewayConfig {
  razorpayConfigured: boolean;
  keyId: string | null;
  upiVpa: string;
  merchantName: string;
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
    email?: string;
  };
  theme?: { color?: string };
  handler: (response: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayConstructor {
  new (options: RazorpayOptions): { open: () => void };
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const w = window as unknown as { Razorpay?: RazorpayConstructor };
  if (w.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export async function fetchPaymentConfig(): Promise<PaymentGatewayConfig> {
  try {
    const res = await fetch('/api/payments/config');
    if (!res.ok) throw new Error('Config unavailable');
    return (await res.json()) as PaymentGatewayConfig;
  } catch {
    return {
      razorpayConfigured: false,
      keyId: null,
      upiVpa: 'apnabasket.purnia@upi',
      merchantName: 'APNA BASKET Purnia',
    };
  }
}

export async function runRazorpayPayment(params: {
  amountInRupees: number;
  receipt: string;
  description: string;
  customerName: string;
  customerPhone: string;
}): Promise<{ paymentId: string; orderId: string }> {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded) {
    throw new Error('Could not load Razorpay Checkout. Check your internet connection or use UPI.');
  }

  const orderRes = await fetch('/api/payments/razorpay/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amountInRupees: params.amountInRupees,
      receipt: params.receipt.slice(0, 60),
      customerName: params.customerName.slice(0, 120),
    }),
  });

  const orderData = await orderRes.json();
  if (!orderRes.ok || !orderData?.orderId || !orderData?.keyId) {
    throw new Error(orderData?.error || 'Could not start online payment.');
  }

  const w = window as unknown as { Razorpay?: RazorpayConstructor };
  if (!w.Razorpay) {
    throw new Error('Razorpay Checkout failed to initialize.');
  }

  return new Promise((resolve, reject) => {
    const rzp = new w.Razorpay!({
      key: orderData.keyId,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'APNA BASKET',
      description: params.description,
      order_id: orderData.orderId,
      prefill: {
        name: params.customerName,
        contact: params.customerPhone,
      },
      theme: { color: '#3B0A18' },
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled before completion.')),
      },
      handler: async (resp: RazorpayResponse) => {
        try {
          const verifyRes = await fetch('/api/payments/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(resp),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok || !verifyData?.verified) {
            reject(new Error(verifyData?.error || 'Payment signature verification failed.'));
            return;
          }
          resolve({
            paymentId: verifyData.paymentId || resp.razorpay_payment_id,
            orderId: resp.razorpay_order_id,
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Payment verification failed.'));
        }
      },
    });
    rzp.open();
  });
}
