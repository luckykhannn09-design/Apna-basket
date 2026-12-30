import React, { useMemo, useState } from 'react';
import { CheckCircle2, MapPin, PhoneCall, Truck, Wallet } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DeliveryPartner, Order } from '../types';
import { PURNIA_LOCALITIES } from '../lib/purnia';
import { PurniaMap } from './PurniaMap';

interface DeliveryPanelProps {
  isSignedIn: boolean;
  myPartner: DeliveryPartner | null;
  orders: Order[];
  onSignIn: () => void;
  onRegisterPartner: (payload: {
    name: string;
    phone: string;
    vehicleType: DeliveryPartner['vehicleType'];
    vehicleNumber: string;
    locality: string;
  }) => Promise<void>;
  onAcceptDelivery: (order: Order) => Promise<void>;
  onMarkPickedUp: (order: Order) => Promise<void>;
  onMarkDelivered: (order: Order) => Promise<void>;
}

export const DeliveryPanel: React.FC<DeliveryPanelProps> = ({
  isSignedIn,
  myPartner,
  orders,
  onSignIn,
  onRegisterPartner,
  onAcceptDelivery,
  onMarkPickedUp,
  onMarkDelivered,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleType, setVehicleType] = useState<DeliveryPartner['vehicleType']>('Bike');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [locality, setLocality] = useState(PURNIA_LOCALITIES[0].name);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const availableJobs = useMemo(
    () => orders.filter((o) => o.status === 'ready' && !o.deliveryPartnerOwnerId),
    [orders]
  );
  const myJobs = useMemo(
    () => (myPartner ? orders.filter((o) => o.deliveryPartnerOwnerId === myPartner.ownerId) : []),
    [orders, myPartner]
  );
  const activeJob = myJobs.find((o) => ['ready', 'picked_up'].includes(o.status)) || null;

  const earningsSummary = useMemo(() => {
    const delivered = myJobs.filter((o) => o.status === 'delivered');
    const now = Date.now();
    const cutoff =
      period === 'daily'
        ? now - 86400000
        : period === 'weekly'
        ? now - 7 * 86400000
        : now - 30 * 86400000;
    const filtered = delivered.filter((o) => new Date(o.updatedAt).getTime() >= cutoff);
    const total = filtered.reduce((s, o) => s + o.deliveryCommission, 0);
    const chartData =
      filtered.length > 0
        ? filtered.map((o) => ({ label: `#${o.orderCode.slice(-4)}`, amount: o.deliveryCommission }))
        : [{ label: 'No payouts yet', amount: 0 }];
    return { count: filtered.length, total, chartData };
  }, [myJobs, period]);

  if (!isSignedIn) {
    return (
      <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center max-w-lg mx-auto my-8">
        <Truck className="w-10 h-10 text-[#0E7C47] mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-[#1F1215]">Delivery Partner Panel</h2>
        <p className="text-sm text-[#6B5A5E] mt-1 mb-5">
          Deliver across Purnia with live route navigation and automatic wallet commissions on every completed order.
        </p>
        <button
          onClick={onSignIn}
          className="px-6 py-3 rounded-xl bg-[#3B0A18] text-white text-sm font-bold cursor-pointer"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (!myPartner) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setErrMsg('');
          setMsg('');
          if (phone.trim().length < 10) {
            setErrMsg('Please enter a valid 10-digit mobile number.');
            return;
          }
          try {
            await onRegisterPartner({
              name: name.trim(),
              phone: phone.trim(),
              vehicleType,
              vehicleNumber: vehicleNumber.trim(),
              locality,
            });
            setMsg('Partner registration submitted for Admin approval.');
          } catch (err) {
            setErrMsg(err instanceof Error ? err.message : 'Unable to submit registration.');
          }
        }}
        className="max-w-xl mx-auto bg-white rounded-3xl p-6 md:p-8 border border-[#EAE0D5] space-y-4"
      >
        <h2 className="font-display text-xl font-bold text-[#1F1215]">Join Apna Basket Delivery Fleet</h2>
        <p className="text-xs text-[#6B5A5E]">Commission is credited directly into your digital wallet upon delivery.</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 px-3 rounded-xl border border-[#E0D4C6] text-sm"
          />
          <input
            required
            placeholder="Mobile Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-11 px-3 rounded-xl border border-[#E0D4C6] text-sm"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as DeliveryPartner['vehicleType'])}
            className="h-11 px-3 rounded-xl border border-[#E0D4C6] text-sm"
          >
            {['Bike', 'Scooter', 'E-Rickshaw', 'Cycle'].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <input
            placeholder="Vehicle Number (e.g. BR-11-AB-1234)"
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value)}
            className="h-11 px-3 rounded-xl border border-[#E0D4C6] text-sm"
          />
        </div>
        <select
          value={locality}
          onChange={(e) => setLocality(e.target.value)}
          className="w-full h-11 px-3 rounded-xl border border-[#E0D4C6] text-sm"
        >
          {PURNIA_LOCALITIES.map((l) => (
            <option key={l.id} value={l.name}>
              Base area: {l.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="w-full h-12 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white font-bold text-sm cursor-pointer"
        >
          Submit Delivery Registration
        </button>
        {errMsg && <p className="text-xs text-[#871C36] font-semibold">{errMsg}</p>}
        {msg && <p className="text-xs text-[#0E7C47] font-semibold">{msg}</p>}
      </form>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-[#095B33] to-[#0E7C47] text-white rounded-3xl p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-white/80 font-semibold">
            {myPartner.approvedStatus === 'approved' ? 'Verified Rider' : 'Pending Admin Approval'} · {myPartner.vehicleType}
          </p>
          <h2 className="font-display text-2xl font-bold mt-0.5">{myPartner.name}</h2>
          <p className="text-xs text-white/80">
            Auto-Commission: {myPartner.commissionType === 'fixed' ? `₹${myPartner.commissionValue}/delivery` : `${myPartner.commissionValue}%`}
          </p>
        </div>
        <div className="bg-white/15 rounded-2xl px-5 py-3 text-right tabular-nums">
          <p className="text-xs text-white/80 inline-flex items-center gap-1">
            <Wallet className="w-3.5 h-3.5" />
            Digital Wallet
          </p>
          <p className="font-display text-2xl font-extrabold">₹{myPartner.walletBalance}</p>
        </div>
      </div>

      {errMsg && (
        <div className="rounded-xl bg-[#871C36]/10 text-[#6B1228] px-4 py-3 text-xs font-semibold">
          {errMsg}
        </div>
      )}

      {/* Active Delivery Map */}
      {activeJob && (
        <div className="bg-white rounded-3xl border border-[#EAE0D5] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[#1F1215]">
                Active Delivery #{activeJob.orderCode}
              </h3>
              <p className="text-xs text-[#6B5A5E]">
                Pickup: {activeJob.shopName} → Drop: {activeJob.customerAddress}
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href={`tel:${activeJob.customerPhone}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E0D4C6] text-xs font-bold text-[#3B0A18]"
              >
                <PhoneCall className="w-4 h-4" />
                Call Customer
              </a>
              {activeJob.status === 'ready' && (
                <button
                  onClick={async () => {
                    setErrMsg('');
                    try {
                      await onMarkPickedUp(activeJob);
                    } catch (err) {
                      setErrMsg(err instanceof Error ? err.message : 'Unable to update pickup status.');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#D9A441] text-[#24060E] text-xs font-bold cursor-pointer"
                >
                  Mark Picked Up
                </button>
              )}
              {activeJob.status === 'picked_up' && (
                <button
                  onClick={async () => {
                    setErrMsg('');
                    try {
                      await onMarkDelivered(activeJob);
                    } catch (err) {
                      setErrMsg(err instanceof Error ? err.message : 'Unable to complete delivery.');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0E7C47] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Mark Delivered (+₹{activeJob.deliveryCommission})
                </button>
              )}
            </div>
          </div>

          <PurniaMap
            pickup={{ lat: activeJob.shopLat, lng: activeJob.shopLng, label: activeJob.shopName }}
            customer={{ lat: activeJob.customerLat, lng: activeJob.customerLng, label: activeJob.customerName }}
            showRoute
            heightClass="h-[300px]"
          />
        </div>
      )}

      {/* Available Delivery Queue */}
      <div className="space-y-3">
        <h3 className="font-display text-lg font-bold text-[#1F1215]">
          Ready for Pickup ({availableJobs.length})
        </h3>
        {availableJobs.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5] text-sm text-[#6B5A5E]">
            No ready orders right now. New requests appear automatically when shopkeepers mark orders ready.
          </div>
        ) : (
          availableJobs.map((job) => (
            <div key={job.id} className="bg-white rounded-2xl p-4 border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-bold text-[#1F1215]">
                  #{job.orderCode} · {job.shopName}
                </p>
                <p className="text-xs text-[#6B5A5E] inline-flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {job.customerAddress} ({job.distanceKm.toFixed(1)} km)
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-[#0E7C47] tabular-nums">
                  Earn ₹{job.deliveryCommission}
                </span>
                <button
                  disabled={myPartner.approvedStatus !== 'approved'}
                  onClick={async () => {
                    setErrMsg('');
                    try {
                      await onAcceptDelivery(job);
                    } catch (err) {
                      setErrMsg(err instanceof Error ? err.message : 'Unable to accept delivery.');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0E7C47] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  Accept Delivery
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Earnings Report */}
      <div className="bg-white rounded-3xl border border-[#EAE0D5] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#1F1215]">Earnings Report</h3>
            <p className="text-xs text-[#6B5A5E] tabular-nums">
              {earningsSummary.count} deliveries · ₹{earningsSummary.total} credited (cancelled orders earn ₹0)
            </p>
          </div>
          <div className="flex gap-1 bg-[#F1E9DD] p-1 rounded-xl">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  period === p ? 'bg-white text-[#3B0A18] shadow-sm' : 'text-[#6B5A5E]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={earningsSummary.chartData}>
              <XAxis dataKey="label" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(val) => [`₹${val}`, 'Commission']} />
              <Bar dataKey="amount" fill="#0E7C47" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
