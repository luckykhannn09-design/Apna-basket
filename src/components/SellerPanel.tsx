import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  PackageCheck,
  Pencil,
  Plus,
  Store,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Order, OrderStatus, Product, ProductCategory, Shop } from '../types';
import { BRAND_IMAGES, CATEGORIES, PURNIA_LOCALITIES } from '../lib/purnia';

interface SellerPanelProps {
  isSignedIn: boolean;
  myShop: Shop | null;
  orders: Order[];
  products: Product[];
  alertPermission: string;
  onSignIn: () => void;
  onRegisterShop: (payload: {
    ownerName: string;
    shopName: string;
    phone: string;
    locality: string;
    address: string;
    lat: number;
    lng: number;
  }) => Promise<void>;
  onSaveProduct: (payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, editId?: string) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateOrderStatus: (order: Order, nextStatus: OrderStatus) => Promise<void>;
  onEnableAlerts: () => Promise<void>;
  onTestBellAlert: () => void;
}

const IMAGE_PRESETS = [
  { label: 'Pantry / Grocery', url: BRAND_IMAGES.topDeals },
  { label: 'Makhana / Snacks', url: BRAND_IMAGES.snacks },
  { label: 'Chai / Drinks', url: BRAND_IMAGES.drinks },
  { label: 'Beauty / Skincare', url: BRAND_IMAGES.beauty },
  { label: 'Fashion / Winter', url: BRAND_IMAGES.fashion },
  { label: 'Festive Hamper', url: BRAND_IMAGES.hero },
];

export const SellerPanel: React.FC<SellerPanelProps> = ({
  isSignedIn,
  myShop,
  orders,
  products,
  alertPermission,
  onSignIn,
  onRegisterShop,
  onSaveProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onEnableAlerts,
  onTestBellAlert,
}) => {
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [localityId, setLocalityId] = useState(PURNIA_LOCALITIES[0].id);
  const [address, setAddress] = useState('');
  const [tab, setTab] = useState<'orders' | 'products' | 'earnings'>('orders');

  // Product editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState<ProductCategory>('Grocery');
  const [pPrice, setPPrice] = useState('');
  const [pMrp, setPMrp] = useState('');
  const [pUnit, setPUnit] = useState('500 g');
  const [pStock, setPStock] = useState('25');
  const [pImageUrl, setPImageUrl] = useState(BRAND_IMAGES.topDeals);
  const [pDesc, setPDesc] = useState('');
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const shopOrders = useMemo(
    () => (myShop ? orders.filter((o) => o.shopId === myShop.id) : []),
    [orders, myShop]
  );
  const shopProducts = useMemo(
    () => (myShop ? products.filter((p) => p.shopId === myShop.id) : []),
    [products, myShop]
  );
  const pendingAlerts = shopOrders.filter((o) => o.status === 'placed');

  const earningsChart = useMemo(() => {
    const map: Record<string, number> = {};
    shopOrders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
      .forEach((o) => {
        const day = o.createdAt.slice(5, 10);
        map[day] = (map[day] || 0) + o.sellerEarning;
      });
    const rows = Object.entries(map).map(([day, earning]) => ({ day, earning }));
    return rows.length > 0 ? rows : [{ day: 'Today', earning: 0 }];
  }, [shopOrders]);

  if (!isSignedIn) {
    return (
      <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center max-w-lg mx-auto my-8">
        <Store className="w-10 h-10 text-[#6B1228] mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-[#1F1215]">Apna Basket Seller Panel</h2>
        <p className="text-sm text-[#6B5A5E] mt-1 mb-5">
          Register your Purnia shop, manage inventory, and receive loud bell alerts for every new customer order.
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

  if (!myShop) {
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
          const loc = PURNIA_LOCALITIES.find((l) => l.id === localityId) || PURNIA_LOCALITIES[0];
          try {
            await onRegisterShop({
              ownerName: ownerName.trim(),
              shopName: shopName.trim(),
              phone: phone.trim(),
              locality: loc.name,
              address: address.trim(),
              lat: loc.lat,
              lng: loc.lng,
            });
            setMsg('Shop registered! Awaiting Admin approval.');
          } catch (err) {
            setErrMsg(err instanceof Error ? err.message : 'Unable to register shop.');
          }
        }}
        className="max-w-xl mx-auto bg-white rounded-3xl p-6 md:p-8 border border-[#EAE0D5] space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#3B0A18] text-[#D9A441] flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#1F1215]">Register Your Purnia Shop</h2>
            <p className="text-xs text-[#6B5A5E]">Admin approval is required before products go live.</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Shopkeeper Full Name"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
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
        <input
          required
          placeholder="Shop Name (e.g. Verma Kirana Store)"
          value={shopName}
          onChange={(e) => setShopName(e.target.value)}
          className="w-full h-11 px-3 rounded-xl border border-[#E0D4C6] text-sm"
        />
        <select
          value={localityId}
          onChange={(e) => setLocalityId(e.target.value)}
          className="w-full h-11 px-3 rounded-xl border border-[#E0D4C6] text-sm"
        >
          {PURNIA_LOCALITIES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}, Purnia ({l.pincode})
            </option>
          ))}
        </select>
        <textarea
          required
          rows={2}
          placeholder="Complete shop address & landmark"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="w-full p-3 rounded-xl border border-[#E0D4C6] text-sm"
        />
        <button
          type="submit"
          className="w-full h-12 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white font-bold text-sm cursor-pointer"
        >
          Submit Shop for Approval
        </button>
        {errMsg && <p className="text-xs text-[#871C36] font-semibold">{errMsg}</p>}
        {msg && <p className="text-xs text-[#0E7C47] font-semibold">{msg}</p>}
      </form>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setMsg('');
    const priceNum = Number(pPrice);
    const mrpNum = Number(pMrp) || priceNum;
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setErrMsg('Product price must be greater than ₹0.');
      return;
    }
    if (mrpNum < priceNum) {
      setErrMsg('MRP must be equal to or greater than selling price.');
      return;
    }
    try {
      await onSaveProduct(
        {
          shopId: myShop.id,
          ownerId: myShop.ownerId,
          shopName: myShop.shopName,
          name: pName.trim(),
          category: pCategory,
          description: pDesc.trim(),
          price: priceNum,
          mrp: mrpNum,
          unit: pUnit.trim(),
          stock: Math.max(0, Number(pStock) || 0),
          imageUrl: pImageUrl,
          isActive: true,
          rating: 4.7,
          isFavourite: false,
        },
        editingId || undefined
      );
      setEditingId(null);
      setPName('');
      setPPrice('');
      setPMrp('');
      setPDesc('');
      setMsg('Product saved to Apna Basket catalog.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save product.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Shop Header & Alert Controls */}
      <div className="bg-gradient-to-r from-[#3B0A18] to-[#6B1228] text-white rounded-3xl p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#F4D078] font-semibold">
            {myShop.approvedStatus === 'approved'
              ? 'Approved Shopkeeper'
              : myShop.approvedStatus === 'rejected'
              ? 'Registration Rejected'
              : 'Pending Admin Approval'}
            {' · '}Commission: {myShop.commissionPercent}%
          </p>
          <h2 className="font-display text-2xl font-bold mt-0.5">{myShop.shopName}</h2>
          <p className="text-xs text-white/80">{myShop.address}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onEnableAlerts}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {alertPermission === 'granted' ? 'Lock-Screen Alerts Active' : 'Enable Lock-Screen Alerts'}
          </button>
          <button
            type="button"
            onClick={onTestBellAlert}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D9A441] text-[#24060E] hover:bg-[#e5b352] text-xs font-bold cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            Test Bell Alert
          </button>
        </div>
      </div>

      {/* Live Incoming Order Banner */}
      {pendingAlerts.length > 0 && (
        <div className="bg-[#FFF7E6] border-2 border-[#D9A441] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BellRing className="w-6 h-6 text-[#6B1228] animate-apna-bell" />
            <div>
              <p className="font-bold text-sm text-[#24060E]">
                {pendingAlerts.length} New Order{pendingAlerts.length > 1 ? 's' : ''} Waiting!
              </p>
              <p className="text-xs text-[#6B5A5E]">Accept immediately to silence the bell and start packing.</p>
            </div>
          </div>
          <button
            onClick={() => onUpdateOrderStatus(pendingAlerts[0], 'accepted')}
            className="px-4 py-2 rounded-xl bg-[#0E7C47] text-white text-xs font-bold cursor-pointer"
          >
            Accept #{pendingAlerts[0].orderCode}
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
          <p className="text-xs text-[#7A656B]">Total Sales</p>
          <p className="font-display text-2xl font-bold text-[#1F1215] mt-1">₹{myShop.totalSales}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
          <p className="text-xs text-[#7A656B]">Net Seller Earnings</p>
          <p className="font-display text-2xl font-bold text-[#0E7C47] mt-1">₹{myShop.totalEarnings}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
          <p className="text-xs text-[#7A656B]">Admin Commission ({myShop.commissionPercent}%)</p>
          <p className="font-display text-2xl font-bold text-[#6B1228] mt-1">₹{myShop.totalCommissionPaid}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5]">
          <p className="text-xs text-[#7A656B]">Active Products</p>
          <p className="font-display text-2xl font-bold text-[#1F1215] mt-1">{shopProducts.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-[#F1E9DD] p-1 rounded-xl w-fit">
        {(['orders', 'products', 'earnings'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-xs font-bold capitalize cursor-pointer transition ${
              tab === t ? 'bg-white text-[#3B0A18] shadow-sm' : 'text-[#6B5A5E]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {errMsg && <p className="text-xs text-[#871C36] font-semibold">{errMsg}</p>}
      {msg && <p className="text-xs text-[#0E7C47] font-semibold">{msg}</p>}

      {tab === 'orders' && (
        <div className="space-y-3">
          {shopOrders.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-[#EAE0D5] text-center text-sm text-[#6B5A5E]">
              No customer orders assigned to your shop yet.
            </div>
          ) : (
            shopOrders.map((order) => (
              <div key={order.id} className="bg-white rounded-2xl p-5 border border-[#EAE0D5] space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-lg text-[#1F1215]">
                      Order #{order.orderCode} · {order.customerName}
                    </p>
                    <p className="text-xs text-[#6B5A5E]">
                      {order.customerAddress} · {order.customerPhone}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-lg text-[#1F1215]">₹{order.totalAmount}</p>
                    <p className="text-xs text-[#0E7C47] font-semibold">
                      Your share: ₹{order.sellerEarning} (Fee ₹{order.adminCommission})
                    </p>
                  </div>
                </div>
                <div className="bg-[#FAF6F0] rounded-xl p-3 text-xs space-y-1">
                  {order.items.map((item) => (
                    <div key={item.productId} className="flex justify-between">
                      <span>
                        {item.name} × {item.qty}
                      </span>
                      <span className="font-semibold tabular-nums">₹{item.price * item.qty}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#6B1228] capitalize mr-2">
                    Status: {order.status.replace('_', ' ')}
                  </span>
                  {order.status === 'placed' && (
                    <>
                      <button
                        onClick={() => onUpdateOrderStatus(order, 'accepted')}
                        className="px-4 py-2 rounded-xl bg-[#0E7C47] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Accept Order
                      </button>
                      <button
                        onClick={() => onUpdateOrderStatus(order, 'cancelled')}
                        className="px-3.5 py-2 rounded-xl border border-[#871C36]/30 text-[#871C36] text-xs font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {order.status === 'accepted' && (
                    <button
                      onClick={() => onUpdateOrderStatus(order, 'packing')}
                      className="px-4 py-2 rounded-xl bg-[#D9A441] text-[#24060E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PackageCheck className="w-4 h-4" />
                      Start Packing
                    </button>
                  )}
                  {order.status === 'packing' && (
                    <button
                      onClick={() => onUpdateOrderStatus(order, 'ready')}
                      className="px-4 py-2 rounded-xl bg-[#3B0A18] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PackageCheck className="w-4 h-4" />
                      Order Ready for Pickup
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSave} className="lg:col-span-5 bg-white rounded-2xl p-5 border border-[#EAE0D5] space-y-3 h-fit">
            <h3 className="font-display font-bold text-lg text-[#1F1215]">
              {editingId ? 'Edit Product' : 'Add New Product'}
            </h3>
            <input
              required
              placeholder="Product Name"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value as ProductCategory)}
                className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              >
                {CATEGORIES.filter((c) => c.id !== 'All').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Unit (e.g. 500 g)"
                value={pUnit}
                onChange={(e) => setPUnit(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                required
                type="number"
                placeholder="Price ₹"
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
              <input
                required
                type="number"
                placeholder="MRP ₹"
                value={pMrp}
                onChange={(e) => setPMrp(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
              <input
                required
                type="number"
                placeholder="Stock"
                value={pStock}
                onChange={(e) => setPStock(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
              />
            </div>
            <select
              value={pImageUrl}
              onChange={(e) => setPImageUrl(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#E0D4C6] text-sm"
            >
              {IMAGE_PRESETS.map((preset) => (
                <option key={preset.label} value={preset.url}>
                  Photo: {preset.label}
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              placeholder="Short description"
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
              className="w-full p-3 rounded-xl border border-[#E0D4C6] text-sm"
            />
            <button
              type="submit"
              disabled={myShop.approvedStatus !== 'approved'}
              className="w-full h-11 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Update Product' : 'Add Product'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {shopProducts.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl p-3.5 border border-[#EAE0D5] flex items-center gap-3">
                <img src={p.imageUrl} alt={p.name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-[#1F1215] truncate">{p.name}</p>
                  <p className="text-xs text-[#7A656B]">
                    {p.category} · {p.unit} · Stock: {p.stock}
                  </p>
                  <p className="text-sm font-bold text-[#0E7C47] tabular-nums">
                    ₹{p.price} <span className="text-xs text-[#9A878C] line-through font-normal">₹{p.mrp}</span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingId(p.id);
                    setPName(p.name);
                    setPCategory(p.category);
                    setPPrice(String(p.price));
                    setPMrp(String(p.mrp));
                    setPUnit(p.unit);
                    setPStock(String(p.stock));
                    setPImageUrl(p.imageUrl);
                    setPDesc(p.description || '');
                  }}
                  className="p-2 rounded-lg text-[#3B0A18] hover:bg-[#F4ECE2] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDeleteProduct(p.id)}
                  className="p-2 rounded-lg text-[#871C36] hover:bg-[#871C36]/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'earnings' && (
        <div className="bg-white rounded-2xl p-6 border border-[#EAE0D5]">
          <h3 className="font-display font-bold text-lg text-[#1F1215] mb-4">
            Net Seller Earnings (after {myShop.commissionPercent}% Admin Commission)
          </h3>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={earningsChart}>
                <XAxis dataKey="day" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(val) => [`₹${val}`, 'Net Earning']} />
                <Bar dataKey="earning" fill="#0E7C47" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
