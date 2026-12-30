import React from 'react';
import { BellRing, CheckCircle2, MapPin, PackageCheck, Volume2, VolumeX } from 'lucide-react';
import { Language, Order } from '../types';

interface NewOrderAlertModalProps {
  order: Order | null;
  language?: Language;
  onAccept: (order: Order) => void;
  onReplaySound: (order: Order) => void;
  onMute: () => void;
  onClose: () => void;
}

export const NewOrderAlertModal: React.FC<NewOrderAlertModalProps> = ({
  order,
  language = 'hi',
  onAccept,
  onReplaySound,
  onMute,
  onClose,
}) => {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl overflow-hidden bg-[#FAF6F0] border-2 border-[#D9A441] shadow-2xl">
        <div className="bg-gradient-to-r from-[#3B0A18] via-[#6B1228] to-[#3B0A18] text-white px-6 py-5 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#D9A441] text-[#24060E] flex items-center justify-center shrink-0 shadow-lg">
            <BellRing className="w-8 h-8 animate-apna-bell" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#F4D078]">
              {language === 'hi' ? 'आपका नया ऑर्डर आया है!' : 'Your New Order Has Arrived!'}
            </p>
            <h2 className="font-display text-2xl font-extrabold leading-tight truncate">
              Order #{order.orderCode}
            </h2>
            <p className="text-xs text-white/85 truncate">
              {order.shopName} · Bell & Voice Alert Active
            </p>
          </div>
          <button
            type="button"
            onClick={() => onReplaySound(order)}
            title="Replay bell and voice announcement"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E6DCD0]">
            <div>
              <p className="text-xs text-[#7A656B]">Customer</p>
              <p className="font-bold text-base text-[#1F1215]">{order.customerName}</p>
              <p className="text-xs text-[#5C494E] mt-0.5 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {order.customerLocality || order.customerAddress}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-[#7A656B]">Total Amount</p>
              <p className="font-display text-2xl font-extrabold text-[#0E7C47] tabular-nums">
                ₹{order.totalAmount}
              </p>
              <p className="text-[11px] font-semibold text-[#6B1228]">{order.paymentMethod}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#7A656B]">
              Ordered Items ({order.items.reduce((sum, i) => sum + i.qty, 0)})
            </p>
            <div className="bg-white rounded-2xl border border-[#EAE0D5] divide-y divide-[#F1E9DD]">
              {order.items.map((item) => (
                <div key={item.productId} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1F1215] truncate">{item.name}</p>
                    <p className="text-xs text-[#7A656B]">{item.unit}</p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-sm font-bold text-[#3B0A18]">× {item.qty}</span>
                    <p className="text-xs text-[#6B5A5E]">₹{item.price * item.qty}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0E7C47]/8 rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-[#0E7C47]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <PackageCheck className="w-4 h-4" />
              Your Net Earning ({100 - order.commissionPercent}%)
            </span>
            <span className="font-bold text-sm tabular-nums">₹{order.sellerEarning}</span>
          </div>
        </div>

        <div className="p-4 bg-white border-t border-[#E6DCD0] flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onMute}
            className="h-12 px-4 rounded-xl border border-[#D8CBBF] text-[#3B0A18] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#FAF6F0] cursor-pointer"
          >
            <VolumeX className="w-4 h-4" />
            {language === 'hi' ? 'घंटी बंद करें' : 'Silence Bell'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-12 px-4 rounded-xl text-[#6B5A5E] text-sm font-semibold hover:bg-[#F4ECE2] cursor-pointer"
          >
            Later
          </button>
          <button
            type="button"
            onClick={() => onAccept(order)}
            className="flex-1 h-12 px-5 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5" />
            {language === 'hi' ? 'ऑर्डर स्वीकार करें' : 'Accept Order Now'}
          </button>
        </div>
      </div>
    </div>
  );
};
