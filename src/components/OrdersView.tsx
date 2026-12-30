import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquareWarning,
  Package,
  PhoneCall,
  RefreshCcw,
  Truck,
  XCircle,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { PurniaMap } from './PurniaMap';

interface OrdersViewProps {
  orders: Order[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onReorder: (order: Order) => void;
  onCancelOrder: (order: Order, reason: string) => Promise<void>;
  onSubmitComplaint: (payload: { orderId?: string; subject: string; message: string }) => Promise<void>;
}

const STEPS: Array<{ id: OrderStatus; label: string }> = [
  { id: 'placed', label: 'Placed' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'packing', label: 'Packing' },
  { id: 'ready', label: 'Ready' },
  { id: 'picked_up', label: 'On the way' },
  { id: 'delivered', label: 'Delivered' },
];

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  isSignedIn,
  onSignIn,
  onReorder,
  onCancelOrder,
  onSubmitComplaint,
}) => {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('Changed my mind');
  const [complaintOrder, setComplaintOrder] = useState<Order | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errMsg, setErrMsg] = useState('');

  if (!isSignedIn) {
    return (
      <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center max-w-lg mx-auto my-8">
        <Package className="w-10 h-10 text-[#6B1228] mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-[#1F1215]">Track Your Purnia Orders</h2>
        <p className="text-sm text-[#6B5A5E] mt-1 mb-5">
          Sign in with Google to view live delivery maps, order history, and quick reorders.
        </p>
        <button
          onClick={onSignIn}
          className="px-6 py-3 rounded-xl bg-[#3B0A18] text-white text-sm font-bold hover:bg-[#520F22] cursor-pointer"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const activeOrder = orders.find((o) => o.id === selectedOrderId) || orders[0] || null;

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setErrMsg('');
    try {
      await onSubmitComplaint({
        orderId: complaintOrder?.id || undefined,
        subject: subject.trim(),
        message: message.trim(),
      });
      setFeedback('Your support request has been logged. Our Purnia team will reply shortly.');
      setComplaintOrder(null);
      setSubject('');
      setMessage('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to submit support ticket.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1215]">My Orders & Tracking</h2>
          <p className="text-sm text-[#6B5A5E]">Live updates from shopkeeper confirmation to doorstep delivery.</p>
        </div>
        <button
          type="button"
          onClick={() => setComplaintOrder({} as Order)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D8CBBF] bg-white text-xs font-semibold text-[#3B0A18] hover:bg-[#FAF6F0] cursor-pointer"
        >
          <MessageSquareWarning className="w-4 h-4" />
          Raise Support Ticket
        </button>
      </div>

      {errMsg && (
        <div className="rounded-xl bg-[#871C36]/10 text-[#6B1228] px-4 py-3 text-sm font-medium">
          {errMsg}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl bg-[#0E7C47]/10 text-[#0E7C47] px-4 py-3 text-sm font-medium">
          {feedback}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center">
          <Package className="w-10 h-10 text-[#9A878C] mx-auto mb-3" />
          <p className="font-semibold text-[#1F1215]">No orders yet</p>
          <p className="text-sm text-[#6B5A5E] mt-1">Once you place an order, live tracking and route maps will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Order List */}
          <div className="lg:col-span-5 space-y-3">
            {orders.map((order) => {
              const selected = activeOrder?.id === order.id;
              return (
                <button
                  type="button"
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`w-full text-left rounded-2xl p-4 border transition cursor-pointer ${
                    selected
                      ? 'bg-[#3B0A18] text-white border-[#3B0A18] shadow-md'
                      : 'bg-white text-[#1F1215] border-[#EAE0D5] hover:border-[#CBBCAE]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display font-bold text-base">#{order.orderCode}</p>
                      <p className={`text-xs ${selected ? 'text-white/75' : 'text-[#6B5A5E]'}`}>
                        {order.shopName} · {order.items.reduce((s, i) => s + i.qty, 0)} items
                      </p>
                    </div>
                    <span className="font-bold tabular-nums text-base">₹{order.totalAmount}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span
                      className={`font-semibold capitalize ${
                        order.status === 'delivered'
                          ? selected
                            ? 'text-[#7CF0B0]'
                            : 'text-[#0E7C47]'
                          : order.status === 'cancelled' || order.status === 'refunded'
                          ? 'text-[#F87171]'
                          : selected
                          ? 'text-[#F4D078]'
                          : 'text-[#6B1228]'
                      }`}
                    >
                      {order.status.replace('_', ' ')}
                    </span>
                    <span className={selected ? 'text-white/70' : 'text-[#7A656B]'}>
                      {order.paymentMethod} · {order.paymentStatus}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Order Detail & Map */}
          {activeOrder && (
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white rounded-3xl border border-[#EAE0D5] p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#1F1215]">
                      Order #{activeOrder.orderCode}
                    </h3>
                    <p className="text-xs text-[#6B5A5E] mt-0.5 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {activeOrder.customerAddress}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-[#0E7C47] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {activeOrder.isExpress15 ? '15-Min Express' : `${activeOrder.etaMinutes} mins`}
                    </p>
                    <p className="text-xs text-[#7A656B] tabular-nums">{activeOrder.distanceKm.toFixed(1)} km away</p>
                  </div>
                </div>

                {/* Progress Stepper */}
                {activeOrder.status !== 'cancelled' && activeOrder.status !== 'refunded' ? (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {STEPS.map((step, idx) => {
                      const currentIdx = STEPS.findIndex((s) => s.id === activeOrder.status);
                      const done = idx <= currentIdx;
                      return (
                        <div key={step.id} className="text-center space-y-1.5">
                          <div
                            className={`h-2 rounded-full ${
                              done ? 'bg-[#0E7C47]' : 'bg-[#EAE0D5]'
                            }`}
                          />
                          <p
                            className={`text-[11px] font-semibold ${
                              done ? 'text-[#0E7C47]' : 'text-[#8C7A7F]'
                            }`}
                          >
                            {step.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#871C36]/10 text-[#6B1228] px-4 py-3 text-sm font-semibold flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    Order {activeOrder.status}: {activeOrder.cancelReason || 'Closed'}
                  </div>
                )}

                {activeOrder.deliveryPartnerName && (
                  <div className="rounded-2xl bg-[#FAF6F0] p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#0E7C47] text-white flex items-center justify-center">
                        <Truck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#1F1215]">{activeOrder.deliveryPartnerName}</p>
                        <p className="text-xs text-[#6B5A5E]">Delivery Partner assigned</p>
                      </div>
                    </div>
                    {activeOrder.deliveryPartnerPhone && (
                      <a
                        href={`tel:${activeOrder.deliveryPartnerPhone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E0D4C6] text-xs font-bold text-[#0E7C47]"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        Call
                      </a>
                    )}
                  </div>
                )}

                {/* Live Purnia Route Map */}
                <PurniaMap
                  pickup={{ lat: activeOrder.shopLat, lng: activeOrder.shopLng, label: activeOrder.shopName }}
                  customer={{
                    lat: activeOrder.customerLat,
                    lng: activeOrder.customerLng,
                    label: activeOrder.customerName,
                  }}
                  showRoute
                  heightClass="h-[260px]"
                />

                {/* Items */}
                <div className="border-t border-[#F1E9DD] pt-4 space-y-2">
                  {activeOrder.items.map((item) => (
                    <div key={item.productId} className="flex items-center justify-between text-sm tabular-nums">
                      <span className="text-[#4F3E42]">
                        {item.name} × {item.qty}
                      </span>
                      <span className="font-semibold text-[#1F1215]">₹{item.price * item.qty}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between text-sm font-bold text-[#1F1215] pt-2 border-t border-[#F1E9DD] tabular-nums">
                    <span>Total Paid</span>
                    <span>₹{activeOrder.totalAmount}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => onReorder(activeOrder)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white text-xs font-bold cursor-pointer"
                  >
                    <RefreshCcw className="w-4 h-4" />
                    Order Again
                  </button>

                  {['placed', 'accepted'].includes(activeOrder.status) && (
                    <button
                      type="button"
                      onClick={async () => {
                        setErrMsg('');
                        try {
                          await onCancelOrder(activeOrder, cancelReason);
                        } catch (err) {
                          setErrMsg(err instanceof Error ? err.message : 'Unable to cancel order.');
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#871C36]/30 text-[#871C36] text-xs font-bold hover:bg-[#871C36]/8 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancel Order
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setComplaintOrder(activeOrder)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E0D4C6] text-[#4F3E42] text-xs font-semibold hover:bg-[#FAF6F0] cursor-pointer"
                  >
                    <MessageSquareWarning className="w-4 h-4" />
                    Report Issue
                  </button>
                </div>
                {['placed', 'accepted'].includes(activeOrder.status) && (
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Cancellation reason (optional)"
                    className="w-full h-9 px-3 rounded-xl border border-[#EAE0D5] text-xs bg-[#FDFBF8]"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Complaint Modal */}
      {complaintOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setComplaintOrder(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleComplaintSubmit}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display text-xl font-bold text-[#1F1215]">Customer Support</h3>
            {complaintOrder.orderCode && (
              <p className="text-xs text-[#6B5A5E]">Linked to Order #{complaintOrder.orderCode}</p>
            )}
            <input
              type="text"
              placeholder="Subject (e.g. Missing item, Late delivery)"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
            />
            <textarea
              rows={4}
              placeholder="Describe your issue..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              className="w-full p-3 rounded-xl border border-[#E0D4C6] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComplaintOrder(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B5A5E] hover:bg-[#F4ECE2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#3B0A18] text-white text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Submit Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
