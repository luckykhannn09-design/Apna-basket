import React, { useEffect, useState } from 'react';
import {
  Clock,
  CreditCard,
  LocateFixed,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  CartItem,
  Language,
  PaymentMethod,
  PaymentStatus,
  PlatformSettings,
  PurniaLocality,
  Shop,
} from '../types';
import { estimateDelivery, PURNIA_LOCALITIES } from '../lib/purnia';
import { fetchPaymentConfig, PaymentGatewayConfig, runRazorpayPayment } from '../lib/payments';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  shops: Shop[];
  settings: PlatformSettings;
  locality: PurniaLocality;
  language: Language;
  isSignedIn: boolean;
  defaultName?: string;
  defaultPhone?: string;
  defaultAddress?: string;
  placingOrder: boolean;
  onClose: () => void;
  onAdd: (item: CartItem['product']) => void;
  onDecrement: (productId: string) => void;
  onRemove: (productId: string) => void;
  onSelectLocality: (loc: PurniaLocality) => void;
  onSignIn: () => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    customerLat: number;
    customerLng: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    paymentRef?: string;
  }) => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  shops,
  settings,
  locality,
  language,
  isSignedIn,
  defaultName = '',
  defaultPhone = '',
  defaultAddress = '',
  placingOrder,
  onClose,
  onAdd,
  onDecrement,
  onRemove,
  onSelectLocality,
  onSignIn,
  onPlaceOrder,
}) => {
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [address, setAddress] = useState(defaultAddress || `${locality.name}, Purnia, Bihar ${locality.pincode}`);
  const [coords, setCoords] = useState({ lat: locality.lat, lng: locality.lng });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [upiRef, setUpiRef] = useState('');
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [payConfig, setPayConfig] = useState<PaymentGatewayConfig | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
    if (defaultPhone && !phone) setPhone(defaultPhone);
  }, [defaultName, defaultPhone, name, phone]);

  useEffect(() => {
    setCoords({ lat: locality.lat, lng: locality.lng });
    if (!defaultAddress) {
      setAddress(`${locality.name}, Purnia, Bihar ${locality.pincode}`);
    }
  }, [locality, defaultAddress]);

  useEffect(() => {
    if (!open) return;
    fetchPaymentConfig().then(setPayConfig);
  }, [open]);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const mrpTotal = items.reduce((sum, i) => sum + i.product.mrp * i.qty, 0);
  const totalSavings = Math.max(0, mrpTotal - subtotal);
  const deliveryFee =
    subtotal >= settings.freeDeliveryThreshold || subtotal === 0 ? 0 : settings.baseDeliveryFee;
  const totalAmount = subtotal + deliveryFee;
  const remainingForFree = Math.max(0, settings.freeDeliveryThreshold - subtotal);

  const primaryShop = shops.find((s) => s.id === items[0]?.product.shopId) || shops[0];
  const eta = primaryShop
    ? estimateDelivery(primaryShop.lat, primaryShop.lng, coords.lat, coords.lng, primaryShop.avgPrepMins)
    : { distanceKm: 1.5, etaMinutes: 15, isExpress15: true, label: '15 mins · Express' };

  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(
    payConfig?.upiVpa || 'apnabasket.purnia@upi'
  )}&pn=${encodeURIComponent(payConfig?.merchantName || 'APNA BASKET')}&am=${totalAmount.toFixed(
    2
  )}&cu=INR&tn=${encodeURIComponent('Apna Basket Purnia Order')}`;

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setError('Location detection is not supported on this browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setAddress((prev) =>
          prev.includes('GPS:')
            ? prev
            : `${prev} (GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
        setLocating(false);
      },
      () => {
        setError('Could not access GPS permission. Please select your Purnia area manually.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (items.length === 0) return;
    if (!name.trim() || phone.trim().length < 10 || address.trim().length < 6) {
      setError('Please enter your full name, valid 10-digit mobile number, and delivery address.');
      return;
    }
    if (paymentMethod === 'RAZORPAY' && !payConfig?.razorpayConfigured) {
      setError(
        'Razorpay live gateway keys are not configured on the server yet. Please use UPI or Cash on Delivery.'
      );
      return;
    }
    if (paymentMethod === 'UPI' && upiRef.trim().length < 6) {
      setError('Complete payment in your UPI app and enter the 12-digit UTR / reference ID to verify.');
      return;
    }

    try {
      let paymentStatus: PaymentStatus = 'pending';
      let paymentRef: string | undefined = paymentMethod === 'UPI' ? upiRef.trim() : undefined;

      if (paymentMethod === 'RAZORPAY') {
        setVerifyingPayment(true);
        const verified = await runRazorpayPayment({
          amountInRupees: totalAmount,
          receipt: `AB-${Date.now()}`,
          description: `Apna Basket Order (${items.length} items)`,
          customerName: name.trim(),
          customerPhone: phone.trim(),
        });
        paymentStatus = 'paid';
        paymentRef = verified.paymentId;
      }

      await onPlaceOrder({
        customerName: name.trim(),
        customerPhone: phone.trim(),
        customerAddress: address.trim(),
        customerLat: coords.lat,
        customerLng: coords.lng,
        paymentMethod,
        paymentStatus,
        paymentRef,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order. Please try again.');
    } finally {
      setVerifyingPayment(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#FAF6F0] h-full flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 bg-[#3B0A18] text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display text-xl font-bold leading-tight">
              {language === 'hi' ? 'आपकी बास्केट' : 'Your Basket'}
            </h2>
            <p className="text-xs text-[#F4D078] inline-flex items-center gap-1 mt-0.5">
              <Clock className="w-3.5 h-3.5" />
              {eta.label} ({eta.distanceKm.toFixed(1)} km)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#3B0A18]/8 text-[#3B0A18] flex items-center justify-center mb-4">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <p className="font-semibold text-[#1F1215]">Your basket is empty</p>
            <p className="text-sm text-[#6B5A5E] mt-1 max-w-xs">
              Add groceries, makhana, chai, beauty or winter wear from trusted Purnia shops.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {remainingForFree > 0 ? (
                <div className="bg-[#0E7C47]/8 rounded-xl px-4 py-2.5 text-xs text-[#0E7C47] font-semibold">
                  Add ₹{remainingForFree} more to unlock FREE delivery in Purnia!
                </div>
              ) : (
                <div className="bg-[#0E7C47]/12 rounded-xl px-4 py-2.5 text-xs text-[#0E7C47] font-semibold">
                  Free delivery unlocked on this order!
                </div>
              )}

              {/* Cart Items */}
              <div className="bg-white rounded-2xl border border-[#EAE0D5] divide-y divide-[#F1E9DD]">
                {items.map(({ product, qty }) => (
                  <div key={product.id} className="p-3.5 flex items-center gap-3">
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-cover bg-[#F1E9DD] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#1F1215] truncate">{product.name}</p>
                      <p className="text-xs text-[#7A656B]">
                        {product.unit} · {product.shopName}
                      </p>
                      <div className="flex items-center gap-2 mt-1 tabular-nums">
                        <span className="text-sm font-bold text-[#1F1215]">₹{product.price * qty}</span>
                        {product.mrp > product.price && (
                          <span className="text-xs text-[#9A878C] line-through">₹{product.mrp * qty}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <div className="inline-flex items-center bg-[#0E7C47] text-white rounded-lg h-8 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => onDecrement(product.id)}
                          className="w-7 h-8 flex items-center justify-center hover:bg-[#095B33] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold tabular-nums">{qty}</span>
                        <button
                          type="button"
                          onClick={() => onAdd(product)}
                          className="w-7 h-8 flex items-center justify-center hover:bg-[#095B33] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        className="text-[11px] text-[#871C36] inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Details */}
              <div className="bg-white rounded-2xl border border-[#EAE0D5] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1F1215]">Delivery Details</h3>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    className="text-xs font-semibold text-[#0E7C47] inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    {locating ? 'Locating...' : 'Detect GPS'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm bg-[#FDFBF8] focus:outline-none focus:ring-2 focus:ring-[#6B1228]/30"
                  />
                  <input
                    type="tel"
                    placeholder="10-digit Mobile"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm bg-[#FDFBF8] focus:outline-none focus:ring-2 focus:ring-[#6B1228]/30"
                  />
                </div>

                <select
                  value={locality.id}
                  onChange={(e) => {
                    const next = PURNIA_LOCALITIES.find((l) => l.id === e.target.value);
                    if (next) onSelectLocality(next);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm bg-[#FDFBF8] focus:outline-none focus:ring-2 focus:ring-[#6B1228]/30"
                >
                  {PURNIA_LOCALITIES.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}, Purnia ({loc.pincode})
                    </option>
                  ))}
                </select>

                <textarea
                  rows={2}
                  placeholder="House no., lane, landmark in Purnia"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#E0D4C6] text-sm bg-[#FDFBF8] focus:outline-none focus:ring-2 focus:ring-[#6B1228]/30"
                />
              </div>

              {/* Payment Method */}
              <div className="bg-white rounded-2xl border border-[#EAE0D5] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#1F1215]">Payment Method</h3>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    {
                      id: 'COD' as PaymentMethod,
                      title: 'Cash on Delivery (COD)',
                      sub: 'Pay cash or scan rider UPI QR at doorstep',
                      icon: Wallet,
                    },
                    {
                      id: 'UPI' as PaymentMethod,
                      title: 'UPI (PhonePe / Google Pay / Paytm)',
                      sub: payConfig?.upiVpa || 'apnabasket.purnia@upi',
                      icon: Smartphone,
                    },
                    {
                      id: 'RAZORPAY' as PaymentMethod,
                      title: 'Online Gateway (Cards / NetBanking)',
                      sub: payConfig?.razorpayConfigured
                        ? 'Razorpay Live Checkout enabled'
                        : 'Configure RAZORPAY_KEY_ID & SECRET to enable',
                      icon: CreditCard,
                    },
                  ].map(({ id, title, sub, icon: Icon }) => (
                    <button
                      type="button"
                      key={id}
                      onClick={() => setPaymentMethod(id)}
                      className={`w-full text-left p-3 rounded-xl border flex items-center gap-3 transition cursor-pointer ${
                        paymentMethod === id
                          ? 'border-[#0E7C47] bg-[#0E7C47]/6'
                          : 'border-[#EAE0D5] hover:bg-[#FAF6F0]'
                      }`}
                    >
                      <Icon className={`w-5 h-5 shrink-0 ${paymentMethod === id ? 'text-[#0E7C47]' : 'text-[#6B5A5E]'}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#1F1215]">{title}</p>
                        <p className="text-xs text-[#7A656B] truncate">{sub}</p>
                      </div>
                    </button>
                  ))}
                </div>

                {paymentMethod === 'UPI' && (
                  <div className="pt-2 space-y-2 border-t border-[#F1E9DD]">
                    <a
                      href={upiDeepLink}
                      className="w-full h-10 rounded-xl bg-[#3B0A18] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#520F22]"
                    >
                      <Smartphone className="w-4 h-4" />
                      Open UPI App to Pay ₹{totalAmount}
                    </a>
                    <input
                      type="text"
                      placeholder="Enter 12-digit UPI UTR / Reference ID"
                      value={upiRef}
                      onChange={(e) => setUpiRef(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-xs bg-[#FDFBF8]"
                    />
                  </div>
                )}
              </div>

              {/* Bill Summary */}
              <div className="bg-white rounded-2xl border border-[#EAE0D5] p-4 space-y-2 text-sm tabular-nums">
                <div className="flex justify-between text-[#5C494E]">
                  <span>Items Total</span>
                  <span>₹{subtotal}</span>
                </div>
                {totalSavings > 0 && (
                  <div className="flex justify-between text-[#0E7C47] font-medium">
                    <span>Total Savings</span>
                    <span>−₹{totalSavings}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5C494E]">
                  <span>Delivery Fee</span>
                  <span>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
                </div>
                <div className="flex justify-between font-bold text-base text-[#1F1215] pt-2 border-t border-[#EAE0D5]">
                  <span>To Pay</span>
                  <span>₹{totalAmount}</span>
                </div>
                <p className="text-[11px] text-[#7A656B] pt-1 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C47]" />
                  Note: Multi-shop carts route to the primary shopkeeper for fastest 15-min dispatch.
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-[#871C36]/10 text-[#6B1228] px-4 py-3 text-xs font-medium">
                  {error}
                </div>
              )}
            </div>

            <div className="p-4 bg-white border-t border-[#E6DCD0] shrink-0 pb-safe">
              <button
                type="submit"
                disabled={placingOrder || verifyingPayment}
                className="w-full h-13 rounded-2xl bg-[#0E7C47] hover:bg-[#095B33] disabled:opacity-60 text-white font-bold text-base flex items-center justify-between px-5 shadow-lg transition cursor-pointer"
              >
                <span className="tabular-nums">₹{totalAmount}</span>
                <span>
                  {verifyingPayment
                    ? 'Verifying Payment...'
                    : placingOrder
                    ? 'Placing Order...'
                    : !isSignedIn
                    ? 'Sign In & Place Order'
                    : language === 'hi'
                    ? 'ऑर्डर करें →'
                    : 'Place Order →'}
                </span>
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
};
