import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Film,
  Shield,
  SlidersHorizontal,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Complaint, DeliveryPartner, MovieBooking, Order, PlatformSettings, Shop } from '../types';

interface AdminPanelProps {
  isAdmin: boolean;
  shops: Shop[];
  partners: DeliveryPartner[];
  orders: Order[];
  movieBookings: MovieBooking[];
  complaints: Complaint[];
  settings: PlatformSettings;
  onApproveShop: (shop: Shop, status: 'approved' | 'rejected') => Promise<void>;
  onUpdateShopCommission: (shop: Shop, commissionPercent: number) => Promise<void>;
  onApprovePartner: (partner: DeliveryPartner, status: 'approved' | 'rejected') => Promise<void>;
  onUpdateSettings: (next: PlatformSettings) => Promise<void>;
  onRefundOrder: (order: Order) => Promise<void>;
  onRefundMovieBooking: (booking: MovieBooking) => Promise<void>;
  onResolveComplaint: (complaint: Complaint, reply: string) => Promise<void>;
  onSeedCatalog: () => Promise<void>;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  isAdmin,
  shops,
  partners,
  orders,
  movieBookings,
  complaints,
  settings,
  onApproveShop,
  onUpdateShopCommission,
  onApprovePartner,
  onUpdateSettings,
  onRefundOrder,
  onRefundMovieBooking,
  onResolveComplaint,
  onSeedCatalog,
}) => {
  const [tab, setTab] = useState<'overview' | 'shops' | 'riders' | 'orders' | 'movies' | 'complaints' | 'settings'>('overview');
  const [baseFee, setBaseFee] = useState(String(settings.baseDeliveryFee));
  const [freeThreshold, setFreeThreshold] = useState(String(settings.freeDeliveryThreshold));
  const [sellerComm, setSellerComm] = useState(String(settings.defaultSellerCommissionPercent));
  const [riderCommVal, setRiderCommVal] = useState(String(settings.defaultDeliveryCommissionValue));
  const [announcement, setAnnouncement] = useState(settings.announcementText || '');
  const [seeding, setSeeding] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    setBaseFee(String(settings.baseDeliveryFee));
    setFreeThreshold(String(settings.freeDeliveryThreshold));
    setSellerComm(String(settings.defaultSellerCommissionPercent));
    setRiderCommVal(String(settings.defaultDeliveryCommissionValue));
    setAnnouncement(settings.announcementText || '');
  }, [settings]);

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center max-w-lg mx-auto my-8">
        <Shield className="w-10 h-10 text-[#6B1228] mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-[#1F1215]">Admin Access Required</h2>
        <p className="text-sm text-[#6B5A5E] mt-1">
          Sign in with the authorized Apna Basket administrator Google account to manage sellers, riders, commissions, and refunds.
        </p>
      </div>
    );
  }

  const validOrders = orders.filter((o) => !['cancelled', 'refunded'].includes(o.status));
  const totalSales = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalAdminCommission = validOrders.reduce((s, o) => s + o.adminCommission, 0);
  const totalDeliveryPayouts = validOrders
    .filter((o) => o.status === 'delivered')
    .reduce((s, o) => s + o.deliveryCommission, 0);

  const chartData = [
    { metric: 'Sales', value: totalSales },
    { metric: 'Admin Comm.', value: totalAdminCommission },
    { metric: 'Rider Payouts', value: totalDeliveryPayouts },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-[#24060E] via-[#3B0A18] to-[#520F22] text-white rounded-3xl p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#F4D078] font-semibold">Super Admin Console</p>
          <h2 className="font-display text-2xl font-bold mt-0.5">APNA BASKET Control Center</h2>
          <p className="text-xs text-white/75">Approve Purnia sellers & riders, configure commissions, oversee orders & refunds.</p>
        </div>
        <button
          disabled={seeding}
          onClick={async () => {
            setSeeding(true);
            try {
              await onSeedCatalog();
              setStatusMsg('Purnia starter shops & products saved to Firestore.');
            } finally {
              setSeeding(false);
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D9A441] text-[#24060E] text-xs font-bold hover:bg-[#e5b352] cursor-pointer"
        >
          <Database className="w-4 h-4" />
          {seeding ? 'Seeding...' : 'Seed Purnia Catalog'}
        </button>
      </div>

      {errMsg && (
        <div className="rounded-xl bg-[#871C36]/10 text-[#6B1228] px-4 py-3 text-xs font-semibold">
          {errMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl bg-[#0E7C47]/10 text-[#0E7C47] px-4 py-3 text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-[#F1E9DD] p-1 rounded-xl w-fit">
        {(['overview', 'shops', 'riders', 'orders', 'movies', 'complaints', 'settings'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold capitalize cursor-pointer ${
              tab === t ? 'bg-white text-[#3B0A18] shadow-sm' : 'text-[#6B5A5E]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
              <p className="text-xs text-[#7A656B]">Total GMV Sales</p>
              <p className="font-display text-2xl font-bold text-[#1F1215] mt-1">₹{totalSales}</p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
              <p className="text-xs text-[#7A656B]">Admin Commission Earned</p>
              <p className="font-display text-2xl font-bold text-[#0E7C47] mt-1">₹{totalAdminCommission}</p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
              <p className="text-xs text-[#7A656B]">Total Orders</p>
              <p className="font-display text-2xl font-bold text-[#1F1215] mt-1">{orders.length}</p>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
              <p className="text-xs text-[#7A656B]">Registered Shops / Riders</p>
              <p className="font-display text-2xl font-bold text-[#6B1228] mt-1">
                {shops.length} / {partners.length}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-[#EAE0D5]">
            <h3 className="font-display font-bold text-lg text-[#1F1215] mb-4">Revenue & Commission Breakdown</h3>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="metric" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(val) => [`₹${val}`, 'Amount']} />
                  <Bar dataKey="value" fill="#3B0A18" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'shops' && (
        <div className="space-y-3">
          {shops.map((shop) => (
            <div key={shop.id} className="bg-white rounded-2xl p-4 border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Store className="w-6 h-6 text-[#6B1228] shrink-0" />
                <div>
                  <p className="font-bold text-sm text-[#1F1215]">
                    {shop.shopName} <span className="text-xs font-normal text-[#7A656B]">({shop.locality})</span>
                  </p>
                  <p className="text-xs text-[#6B5A5E]">
                    Owner: {shop.ownerName} · Status: <strong className="capitalize">{shop.approvedStatus}</strong> · Sales: ₹{shop.totalSales}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs text-[#5C494E] inline-flex items-center gap-1">
                  Comm %
                  <input
                    type="number"
                    min={0}
                    max={50}
                    defaultValue={shop.commissionPercent}
                    onBlur={(e) => onUpdateShopCommission(shop, Number(e.target.value))}
                    className="w-16 h-8 px-2 rounded-lg border border-[#E0D4C6] text-xs tabular-nums"
                  />
                </label>
                {shop.approvedStatus !== 'approved' && (
                  <button
                    onClick={() => onApproveShop(shop, 'approved')}
                    className="px-3 py-1.5 rounded-lg bg-[#0E7C47] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                )}
                {shop.approvedStatus !== 'rejected' && (
                  <button
                    onClick={() => onApproveShop(shop, 'rejected')}
                    className="px-3 py-1.5 rounded-lg border border-[#871C36]/30 text-[#871C36] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'riders' && (
        <div className="space-y-3">
          {partners.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] text-sm text-[#6B5A5E]">
              No delivery partner registrations yet.
            </div>
          ) : (
            partners.map((partner) => (
              <div key={partner.id} className="bg-white rounded-2xl p-4 border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Truck className="w-6 h-6 text-[#0E7C47]" />
                  <div>
                    <p className="font-bold text-sm text-[#1F1215]">
                      {partner.name} · {partner.vehicleType}
                    </p>
                    <p className="text-xs text-[#6B5A5E] tabular-nums">
                      {partner.phone} · Wallet: ₹{partner.walletBalance} · Status: {partner.approvedStatus}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {partner.approvedStatus !== 'approved' && (
                    <button
                      onClick={() => onApprovePartner(partner, 'approved')}
                      className="px-3 py-1.5 rounded-lg bg-[#0E7C47] text-white text-xs font-bold cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  {partner.approvedStatus !== 'rejected' && (
                    <button
                      onClick={() => onApprovePartner(partner, 'rejected')}
                      className="px-3 py-1.5 rounded-lg border border-[#871C36]/30 text-[#871C36] text-xs font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="bg-white rounded-2xl p-4 border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-3 text-sm tabular-nums">
              <div>
                <p className="font-bold text-[#1F1215]">
                  #{o.orderCode} · {o.customerName} → {o.shopName}
                </p>
                <p className="text-xs text-[#6B5A5E]">
                  Status: {o.status} · Total: ₹{o.totalAmount} · Admin Comm: ₹{o.adminCommission} · Seller: ₹{o.sellerEarning}
                </p>
              </div>
              {o.status !== 'refunded' && (
                <button
                  onClick={() => onRefundOrder(o)}
                  className="px-3 py-1.5 rounded-lg border border-[#871C36]/30 text-[#871C36] text-xs font-bold cursor-pointer"
                >
                  Mark Refunded
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'movies' && (
        <div className="space-y-3">
          {movieBookings.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] text-sm text-[#6B5A5E]">
              No movie ticket bookings yet.
            </div>
          ) : (
            movieBookings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-2xl p-4 border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-3 text-sm tabular-nums"
              >
                <div className="flex items-center gap-3">
                  <Film className="w-5 h-5 text-[#6B1228] shrink-0" />
                  <div>
                    <p className="font-bold text-[#1F1215]">
                      #{b.bookingCode} · {b.movieTitle} ({b.seats.join(', ')})
                    </p>
                    <p className="text-xs text-[#6B5A5E]">
                      {b.customerName} · {b.cinemaName} · {b.showDate} {b.showTime} · ₹{b.totalAmount} ({b.paymentMethod}/{b.paymentStatus})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold capitalize text-[#3B0A18]">{b.status}</span>
                  {b.status !== 'refunded' && (
                    <button
                      onClick={async () => {
                        setErrMsg('');
                        try {
                          await onRefundMovieBooking(b);
                          setStatusMsg(`Movie booking #${b.bookingCode} refunded.`);
                        } catch (err) {
                          setErrMsg(err instanceof Error ? err.message : 'Unable to refund booking.');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#871C36]/30 text-[#871C36] text-xs font-bold cursor-pointer"
                    >
                      Mark Refunded
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'complaints' && (
        <div className="space-y-3">
          {complaints.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] text-sm text-[#6B5A5E]">
              No customer complaints logged.
            </div>
          ) : (
            complaints.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl p-4 border border-[#EAE0D5] space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm text-[#1F1215]">{c.subject}</p>
                  <span className="text-xs font-semibold capitalize text-[#6B1228]">{c.status}</span>
                </div>
                <p className="text-xs text-[#5C494E]">{c.message}</p>
                <p className="text-[11px] text-[#7A656B]">From: {c.customerName}</p>
                {c.status !== 'resolved' && (
                  <button
                    onClick={() =>
                      onResolveComplaint(c, 'Resolved by Apna Basket Purnia Support Team.')
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0E7C47] text-white text-xs font-bold cursor-pointer"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErrMsg('');
            setStatusMsg('');
            const fee = Math.min(500, Math.max(0, Number(baseFee) || 0));
            const thresh = Math.min(50000, Math.max(0, Number(freeThreshold) || 0));
            const sComm = Math.min(50, Math.max(0, Number(sellerComm) || 0));
            const rComm = Math.min(500, Math.max(0, Number(riderCommVal) || 0));
            try {
              await onUpdateSettings({
                ...settings,
                baseDeliveryFee: fee,
                freeDeliveryThreshold: thresh,
                defaultSellerCommissionPercent: sComm,
                defaultDeliveryCommissionValue: rComm,
                announcementText: announcement.trim().slice(0, 240),
                updatedAt: new Date().toISOString(),
              });
              setStatusMsg('Platform settings saved successfully.');
            } catch (err) {
              setErrMsg(err instanceof Error ? err.message : 'Unable to save settings.');
            }
          }}
          className="bg-white rounded-3xl p-6 border border-[#EAE0D5] space-y-4 max-w-xl"
        >
          <h3 className="font-display font-bold text-lg text-[#1F1215] flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-[#6B1228]" />
            Charges & Commission Settings
          </h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="text-xs font-semibold text-[#5C494E] space-y-1 block">
              Base Delivery Fee (₹)
              <input
                type="number"
                value={baseFee}
                onChange={(e) => setBaseFee(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#5C494E] space-y-1 block">
              Free Delivery Above (₹)
              <input
                type="number"
                value={freeThreshold}
                onChange={(e) => setFreeThreshold(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#5C494E] space-y-1 block">
              Default Seller Commission (%)
              <input
                type="number"
                value={sellerComm}
                onChange={(e) => setSellerComm(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#5C494E] space-y-1 block">
              Delivery Commission (₹ / order)
              <input
                type="number"
                value={riderCommVal}
                onChange={(e) => setRiderCommVal(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
            </label>
          </div>
          <label className="text-xs font-semibold text-[#5C494E] space-y-1 block">
            Home Promotional Banner Text
            <input
              type="text"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
            />
          </label>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-[#3B0A18] text-white text-sm font-bold cursor-pointer"
          >
            Save Platform Settings
          </button>
        </form>
      )}
    </div>
  );
};
