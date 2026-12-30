import { useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  Clock,
  Film,
  Heart,
  Home,
  LayoutGrid,
  LogOut,
  MapPin,
  Mic,
  MicOff,
  Package,
  RefreshCcw,
  Search,
  Shield,
  ShoppingBag,
  Store,
  Truck,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  registerServiceWorkerAndGetPushToken,
  signInWithGooglePopup,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {
  BRAND_IMAGES,
  CATEGORIES,
  DEFAULT_PLATFORM_SETTINGS,
  OFFER_CARDS,
  PURNIA_LOCALITIES,
  STARTER_PRODUCTS,
  STARTER_SHOPS,
  estimateDelivery,
  isStoreCurrentlyOpen,
} from './lib/purnia';
import { COPY } from './lib/i18n';
import {
  playBellAndVoiceAlert,
  showLockScreenOrderNotification,
  startLoopingOrderBell,
  stopLoopingOrderBell,
  unlockOrderBellAudio,
} from './lib/soundAlert';
import {
  AppView,
  CartItem,
  Complaint,
  DeliveryPartner,
  Language,
  MovieBooking,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PlatformSettings,
  Product,
  ProductCategory,
  PurniaLocality,
  Shop,
  UserProfile,
} from './types';
import { BrandMark } from './components/BrandMark';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { OrdersView } from './components/OrdersView';
import { SellerPanel } from './components/SellerPanel';
import { DeliveryPanel } from './components/DeliveryPanel';
import { AdminPanel } from './components/AdminPanel';
import { PurniaMap } from './components/PurniaMap';
import { NewOrderAlertModal } from './components/NewOrderAlertModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { MovieBookingView } from './components/MovieBookingView';
import { PURNIA_MOVIES } from './lib/movies';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [view, setView] = useState<AppView>('home');
  const [language, setLanguage] = useState<Language>('en');
  const [locality, setLocality] = useState<PurniaLocality>(PURNIA_LOCALITIES[0]);
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'price-low' | 'price-high' | 'discount'>('popular');
  const [listening, setListening] = useState(false);

  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [remoteShops, setRemoteShops] = useState<Shop[]>([]);
  const [remoteProducts, setRemoteProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [partners, setPartners] = useState<DeliveryPartner[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [movieBookings, setMovieBookings] = useState<MovieBooking[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  const [alertPermission, setAlertPermission] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [ringingOrder, setRingingOrder] = useState<Order | null>(null);
  const seenAlertOrderIdsRef = useRef<Set<string>>(new Set());

  const [toast, setToast] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const t = COPY[language];
  const isAdmin = Boolean(fbUser?.emailVerified && fbUser.email === ADMIN_EMAIL);
  const shops = remoteShops.length > 0 ? remoteShops : STARTER_SHOPS;
  const products = remoteProducts.length > 0 ? remoteProducts : STARTER_PRODUCTS;
  const myShop = useMemo(
    () => (fbUser ? remoteShops.find((s) => s.ownerId === fbUser.uid) || null : null),
    [remoteShops, fbUser]
  );
  const myPartner = useMemo(
    () => (fbUser ? partners.find((p) => p.ownerId === fbUser.uid) || null : null),
    [partners, fbUser]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  };

  // Boot: Firestore connection test + audio unlock + GMP quota listener + SW action listener
  useEffect(() => {
    testFirestoreConnection();

    const unlockOnce = () => {
      unlockOrderBellAudio();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    const handleQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' }).catch(() => {});
      const onSwMessage = (ev: MessageEvent) => {
        if (ev.data?.type === 'APNA_ORDER_ACTION' && ev.data?.orderId) {
          setView('seller');
        }
      };
      navigator.serviceWorker.addEventListener('message', onSwMessage);
      return () => {
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
        window.removeEventListener('gmp-quota-exceeded', handleQuota);
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      };
    }

    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
    };
  }, []);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setOrders([]);
        setPartners([]);
        setComplaints([]);
        setMovieBookings([]);
        stopLoopingOrderBell();
        return;
      }

      const now = new Date().toISOString();
      const userRef = doc(db, 'users', user.uid);
      try {
        await setDoc(
          userRef,
          {
            uid: user.uid,
            displayName: user.displayName || 'Apna Basket Customer',
            email: user.email || '',
            role: user.emailVerified && user.email === ADMIN_EMAIL ? 'admin' : 'customer',
            walletBalance: 0,
            language: 'en',
            wishlist: [],
            createdAt: now,
            updatedAt: now,
          },
          { merge: true }
        );
      } catch {
        // Ignore if user doc already exists with protected fields (immutable role/walletBalance)
      }
    });
    return unsub;
  }, []);

  // Public catalog listeners (shops, products, platform settings)
  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'platform'),
      (snap) => {
        if (snap.exists()) setSettings(snap.data() as PlatformSettings);
      },
      () => {}
    );

    const unsubShops = onSnapshot(
      query(collection(db, 'shops'), limit(50)),
      (snap) => {
        setRemoteShops(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Shop, 'id'>) })));
      },
      () => {}
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), limit(80)),
      (snap) => {
        setRemoteProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
      },
      () => {}
    );

    return () => {
      unsubSettings();
      unsubShops();
      unsubProducts();
    };
  }, []);

  // Authenticated user profile listener
  useEffect(() => {
    if (!authReady || !fbUser) return;
    const unsub = onSnapshot(
      doc(db, 'users', fbUser.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (data.wishlist) setWishlist(data.wishlist);
          if (data.language) setLanguage(data.language);
        }
      },
      (err) => console.warn('Profile listener skipped:', err.message)
    );
    return unsub;
  }, [authReady, fbUser]);

  // Authenticated Orders listener (Admin sees all; users see customer/shop/rider/ready orders)
  useEffect(() => {
    if (!authReady || !fbUser) return;
    const ordersPath = 'orders';
    const uid = fbUser.uid;
    const mergedMap: Record<string, Order> = {};

    const syncState = () => {
      const sorted = Object.values(mergedMap).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setOrders(sorted);
    };

    const unsubs: Array<() => void> = [];

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, ordersPath), limit(100)),
          (snap) => {
            Object.keys(mergedMap).forEach((k) => delete mergedMap[k]);
            snap.docs.forEach((d) => {
              mergedMap[d.id] = { id: d.id, ...(d.data() as Omit<Order, 'id'>) };
            });
            syncState();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, ordersPath)
        )
      );
    } else {
      const queries = [
        query(collection(db, ordersPath), where('customerId', '==', uid), limit(40)),
        query(collection(db, ordersPath), where('shopOwnerId', '==', uid), limit(40)),
        query(collection(db, ordersPath), where('deliveryPartnerOwnerId', '==', uid), limit(40)),
        query(collection(db, ordersPath), where('status', '==', 'ready'), limit(25)),
      ];
      const buckets: Array<Record<string, Order>> = queries.map(() => ({}));
      const syncBuckets = () => {
        Object.keys(mergedMap).forEach((k) => delete mergedMap[k]);
        buckets.forEach((b) => Object.assign(mergedMap, b));
        syncState();
      };
      queries.forEach((qRef, idx) => {
        unsubs.push(
          onSnapshot(
            qRef,
            (snap) => {
              const nextBucket: Record<string, Order> = {};
              snap.docs.forEach((d) => {
                nextBucket[d.id] = { id: d.id, ...(d.data() as Omit<Order, 'id'>) };
              });
              buckets[idx] = nextBucket;
              syncBuckets();
            },
            () => {}
          )
        );
      });
    }

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, fbUser, isAdmin]);

  // Delivery partners & complaints listeners
  useEffect(() => {
    if (!authReady || !fbUser) return;
    const pQuery = isAdmin
      ? query(collection(db, 'deliveryPartners'), limit(50))
      : query(collection(db, 'deliveryPartners'), where('ownerId', '==', fbUser.uid), limit(5));

    const cQuery = isAdmin
      ? query(collection(db, 'complaints'), limit(50))
      : query(collection(db, 'complaints'), where('userId', '==', fbUser.uid), limit(25));

    const mQuery = isAdmin
      ? query(collection(db, 'movieBookings'), limit(60))
      : query(collection(db, 'movieBookings'), where('userId', '==', fbUser.uid), limit(30));

    const unsubP = onSnapshot(
      pQuery,
      (snap) => {
        setPartners(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeliveryPartner, 'id'>) }))
        );
      },
      () => {}
    );
    const unsubC = onSnapshot(
      cQuery,
      (snap) => {
        setComplaints(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Complaint, 'id'>) })));
      },
      () => {}
    );
    const unsubM = onSnapshot(
      mQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MovieBooking, 'id'>) }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setMovieBookings(list);
      },
      () => {}
    );

    return () => {
      unsubP();
      unsubC();
      unsubM();
    };
  }, [authReady, fbUser, isAdmin]);

  // Real-time Shopkeeper Loud Bell & Lock-Screen New Order Alert Watcher
  useEffect(() => {
    if (!fbUser) return;
    const incomingForMe = orders.find(
      (o) =>
        o.shopOwnerId === fbUser.uid &&
        o.status === 'placed' &&
        !o.alertAcknowledged &&
        !seenAlertOrderIdsRef.current.has(o.id)
    );

    if (incomingForMe) {
      seenAlertOrderIdsRef.current.add(incomingForMe.id);
      setRingingOrder(incomingForMe);
      startLoopingOrderBell({
        orderCode: incomingForMe.orderCode,
        customerName: incomingForMe.customerName,
        totalAmount: incomingForMe.totalAmount,
        language,
      });
      const summary = incomingForMe.items.map((i) => `${i.name} x${i.qty}`).join(', ');
      showLockScreenOrderNotification({
        orderId: incomingForMe.id,
        orderCode: incomingForMe.orderCode,
        customerName: incomingForMe.customerName,
        itemsSummary: summary,
        totalAmount: incomingForMe.totalAmount,
      });
    }
  }, [orders, fbUser, language]);

  // Filtered storefront products
  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => p.isActive);
    if (selectedCategory !== 'All') {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameHi && p.nameHi.toLowerCase().includes(q)) ||
          p.category.toLowerCase().includes(q) ||
          p.shopName.toLowerCase().includes(q) ||
          (p.brand && p.brand.toLowerCase().includes(q))
      );
    }
    if (sortBy === 'price-low') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-high') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'discount') {
      list = [...list].sort(
        (a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp
      );
    }
    return list;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const favouriteProducts = useMemo(
    () => products.filter((p) => p.isFavourite || wishlist.includes(p.id)),
    [products, wishlist]
  );

  // Cart helpers
  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const cartTotal = cart.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const getQty = (productId: string) => cart.find((i) => i.product.id === productId)?.qty || 0;

  const handleAdd = (product: Product) => {
    setCart((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) {
        if (found.qty >= product.stock) return prev;
        return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const handleDecrement = (productId: string) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const handleRemove = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleToggleWishlist = async (productId: string) => {
    const next = wishlist.includes(productId)
      ? wishlist.filter((id) => id !== productId)
      : [...wishlist, productId];
    setWishlist(next);
    if (fbUser) {
      try {
        await updateDoc(doc(db, 'users', fbUser.uid), {
          wishlist: next,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Keep local toggle responsive
      }
    }
  };

  // Voice Search (Web Speech API)
  const toggleVoiceSearch = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      showToast('Voice search is not supported on this browser.');
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    const rec = new Rec();
    rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      setSearchQuery(text);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  // Place real Firestore order + notify shopkeeper via server FCM route
  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    customerLat: number;
    customerLng: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    paymentRef?: string;
  }) => {
    if (!fbUser || cart.length === 0) return;
    setPlacingOrder(true);
    try {
      const primaryProduct = cart[0].product;
      const shop = shops.find((s) => s.id === primaryProduct.shopId) || shops[0];
      const subtotal = cart.reduce((sum, i) => sum + i.product.price * i.qty, 0);
      const deliveryFee =
        subtotal >= settings.freeDeliveryThreshold ? 0 : settings.baseDeliveryFee;
      const totalAmount = subtotal + deliveryFee;
      const commissionPercent = shop.commissionPercent ?? settings.defaultSellerCommissionPercent;
      const adminCommission = Math.round((subtotal * commissionPercent) / 100);
      const sellerEarning = Math.max(0, subtotal - adminCommission);
      const deliveryCommission =
        settings.defaultDeliveryCommissionType === 'fixed'
          ? settings.defaultDeliveryCommissionValue
          : Math.round((subtotal * settings.defaultDeliveryCommissionValue) / 100);

      const eta = estimateDelivery(
        shop.lat,
        shop.lng,
        payload.customerLat,
        payload.customerLng,
        shop.avgPrepMins
      );
      const orderId = `ord-${Date.now()}`;
      const orderCode = `AB${String(Date.now()).slice(-6)}`;
      const now = new Date().toISOString();

      const orderDoc: Omit<Order, 'id'> = {
        orderCode,
        customerId: fbUser.uid,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        customerAddress: payload.customerAddress,
        customerLocality: locality.name,
        customerLat: payload.customerLat,
        customerLng: payload.customerLng,
        shopId: shop.id,
        shopOwnerId: shop.ownerId === 'platform-seed' ? fbUser.uid : shop.ownerId,
        shopName: shop.shopName,
        shopAddress: shop.address,
        shopLat: shop.lat,
        shopLng: shop.lng,
        items: cart.map(({ product, qty }) => ({
          productId: product.id,
          name: product.name,
          unit: product.unit,
          price: product.price,
          mrp: product.mrp,
          qty,
          imageUrl: product.imageUrl,
        })),
        subtotal,
        deliveryFee,
        totalAmount,
        paymentMethod: payload.paymentMethod,
        paymentStatus: payload.paymentStatus,
        ...(payload.paymentRef ? { paymentRef: payload.paymentRef } : {}),
        commissionPercent,
        adminCommission,
        sellerEarning,
        deliveryCommission,
        status: 'placed',
        etaMinutes: eta.etaMinutes,
        distanceKm: eta.distanceKm,
        isExpress15: eta.isExpress15,
        alertAcknowledged: false,
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(doc(db, 'orders', orderId), orderDoc);

      // Update shop sales stats if persisted in Firestore
      if (remoteShops.some((s) => s.id === shop.id)) {
        try {
          await updateDoc(doc(db, 'shops', shop.id), {
            totalSales: shop.totalSales + subtotal,
            totalEarnings: shop.totalEarnings + sellerEarning,
            totalCommissionPaid: shop.totalCommissionPaid + adminCommission,
            updatedAt: now,
          });
        } catch {
          // Non-fatal
        }
      }

      // Dispatch server-side FCM high-priority alert to assigned shopkeeper
      fetch('/api/orders/notify-shopkeeper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          orderCode,
          shopId: shop.id,
          shopFcmToken: shop.fcmToken || null,
          customerName: payload.customerName,
          totalAmount,
          itemsSummary: cart.map((i) => `${i.product.name} x${i.qty}`).join(', '),
        }),
      }).catch(() => {});

      setCart([]);
      setCartOpen(false);
      setView('orders');
      showToast(`Order #${orderCode} placed! ${eta.label}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    } finally {
      setPlacingOrder(false);
    }
  };

  // Shopkeeper alert/order progression
  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    stopLoopingOrderBell();
    setRingingOrder(null);
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        alertAcknowledged: true,
        updatedAt: now,
      });
      showToast(`Order #${order.orderCode} → ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Customer cancel
  const handleCancelOrder = async (order: Order, reason: string) => {
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        cancelReason: reason || 'Cancelled by customer',
        updatedAt: now,
      });
      showToast(`Order #${order.orderCode} cancelled.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Delivery partner flows with automatic wallet commission credit on delivered
  const handleAcceptDelivery = async (order: Order) => {
    if (!fbUser || !myPartner) return;
    await updateDoc(doc(db, 'orders', order.id), {
      deliveryPartnerId: myPartner.id,
      deliveryPartnerOwnerId: fbUser.uid,
      deliveryPartnerName: myPartner.name,
      deliveryPartnerPhone: myPartner.phone,
      updatedAt: new Date().toISOString(),
    });
    showToast(`Delivery accepted for #${order.orderCode}`);
  };

  const handleMarkPickedUp = async (order: Order) => {
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'picked_up',
      updatedAt: new Date().toISOString(),
    });
    showToast(`Order #${order.orderCode} marked picked up.`);
  };

  const handleMarkDelivered = async (order: Order) => {
    if (!myPartner) return;
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: 'delivered',
      paymentStatus: 'paid',
      updatedAt: now,
    });
    batch.update(doc(db, 'deliveryPartners', myPartner.id), {
      walletBalance: myPartner.walletBalance + order.deliveryCommission,
      totalDeliveries: myPartner.totalDeliveries + 1,
      totalEarned: myPartner.totalEarned + order.deliveryCommission,
      updatedAt: now,
    });
    batch.set(doc(db, 'transactions', `tx-del-${order.id}`), {
      userId: myPartner.ownerId,
      orderId: order.id,
      role: 'delivery',
      type: 'delivery_commission',
      amount: order.deliveryCommission,
      description: `Automatic delivery payout for Order #${order.orderCode}`,
      createdAt: now,
    });
    await batch.commit();
    showToast(`Delivered! ₹${order.deliveryCommission} credited to your wallet.`);
  };

  // Seed Purnia catalog (explicit Admin action, <= 10 batch docs safe)
  const handleSeedCatalog = async () => {
    if (!fbUser || !isAdmin) return;
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    STARTER_SHOPS.forEach((shop) => {
      batch.set(doc(db, 'shops', shop.id), {
        ...shop,
        ownerId: fbUser.uid,
        createdAt: now,
        updatedAt: now,
      });
    });
    STARTER_PRODUCTS.slice(0, 12).forEach((prod) => {
      batch.set(doc(db, 'products', prod.id), {
        ...prod,
        ownerId: fbUser.uid,
        createdAt: now,
        updatedAt: now,
      });
    });
    batch.set(doc(db, 'settings', 'platform'), {
      ...DEFAULT_PLATFORM_SETTINGS,
      updatedAt: now,
    });
    await batch.commit();
  };

  // Enable Lock-Screen & FCM Alerts
  const handleEnableAlerts = async () => {
    const res = await registerServiceWorkerAndGetPushToken();
    setAlertPermission(res.permission);
    if (res.token && myShop) {
      await updateDoc(doc(db, 'shops', myShop.id), {
        fcmToken: res.token,
        updatedAt: new Date().toISOString(),
      });
    }
    showToast(
      res.permission === 'granted'
        ? 'Lock-screen New Order Alerts enabled!'
        : 'Allow browser notifications to receive lock-screen order alerts.'
    );
  };

  const handleTestBellAlert = () => {
    const sample: Order = orders[0] || {
      id: 'preview-bell',
      orderCode: 'AB9042',
      customerId: fbUser?.uid || 'test',
      customerName: 'Rahul Kumar',
      customerPhone: '+91 98350 00112',
      customerAddress: 'Near Line Bazaar Chowk, Purnia',
      customerLocality: 'Line Bazaar',
      customerLat: 25.7771,
      customerLng: 87.4753,
      shopId: myShop?.id || 'shop-mithila-mart',
      shopOwnerId: fbUser?.uid || 'seller',
      shopName: myShop?.shopName || 'Mithila Super Mart',
      shopLat: 25.7769,
      shopLng: 87.4782,
      items: [
        {
          productId: 'prod-makhana-classic',
          name: 'Roasted Purnia Makhana',
          unit: '150 g',
          price: 185,
          mrp: 290,
          qty: 2,
          imageUrl: BRAND_IMAGES.snacks,
        },
        {
          productId: 'prod-masala-chai',
          name: 'Assam Gold Masala Chai',
          unit: '250 g',
          price: 245,
          mrp: 340,
          qty: 1,
          imageUrl: BRAND_IMAGES.drinks,
        },
      ],
      subtotal: 615,
      deliveryFee: 0,
      totalAmount: 615,
      paymentMethod: 'UPI',
      paymentStatus: 'paid',
      commissionPercent: 5,
      adminCommission: 31,
      sellerEarning: 584,
      deliveryCommission: 30,
      status: 'placed',
      etaMinutes: 14,
      distanceKm: 1.3,
      isExpress15: true,
      alertAcknowledged: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    unlockOrderBellAudio();
    startLoopingOrderBell({
      orderCode: sample.orderCode,
      customerName: sample.customerName,
      totalAmount: sample.totalAmount,
      language: 'hi',
    });
    setRingingOrder(sample);
    showLockScreenOrderNotification({
      orderId: sample.id,
      orderCode: sample.orderCode,
      customerName: sample.customerName,
      itemsSummary: sample.items.map((i) => `${i.name} x${i.qty}`).join(', '),
      totalAmount: sample.totalAmount,
    });
  };

  const storeOpen = isStoreCurrentlyOpen(settings);
  const detailShop = detailProduct ? shops.find((s) => s.id === detailProduct.shopId) : undefined;
  const detailEta = detailShop
    ? estimateDelivery(detailShop.lat, detailShop.lng, locality.lat, locality.lng, detailShop.avgPrepMins)
    : { distanceKm: 1.4, etaMinutes: 15, isExpress15: true, label: '15 mins · Express' };

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1F1215] flex flex-col">
      {/* Google Maps Demo Key Quota Banner */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50">
          Google Maps Platform quota reached. If you are the app owner, visit{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold"
          >
            maps developer site
          </a>{' '}
          for instructions to update your account.
        </div>
      )}

      {/* Rich Dark Burgundy & Maroon Top Header */}
      <header className="bg-gradient-to-b from-[#24060E] via-[#3B0A18] to-[#520F22] text-[#FAF6F0] sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 space-y-3">
          {/* Row 1: Brand, Status, Location, Wallet, Profile */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setView('home')}
              className="flex items-center gap-3 text-left cursor-pointer shrink-0"
            >
              <BrandMark size="md" light />
            </button>

            <div className="hidden md:flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#F4D078] font-medium whitespace-nowrap">
                <Clock className="w-3.5 h-3.5" />
                {storeOpen ? t.openNow : t.closedNow}
              </span>
              <span className="text-white/30">|</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <MapPin className="w-3.5 h-3.5 text-[#7CF0B0]" />
                <select
                  value={locality.id}
                  onChange={(e) => {
                    const next = PURNIA_LOCALITIES.find((l) => l.id === e.target.value);
                    if (next) setLocality(next);
                  }}
                  className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
                >
                  {PURNIA_LOCALITIES.map((loc) => (
                    <option key={loc.id} value={loc.id} className="text-[#1F1215]">
                      {loc.name}, Purnia
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const nextLang: Language = language === 'en' ? 'hi' : 'en';
                  setLanguage(nextLang);
                  if (fbUser) {
                    updateDoc(doc(db, 'users', fbUser.uid), {
                      language: nextLang,
                      updatedAt: new Date().toISOString(),
                    }).catch(() => {});
                  }
                }}
                className="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                {language === 'en' ? 'हि' : 'EN'}
              </button>

              <button
                type="button"
                onClick={() => setView('profile')}
                className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 tabular-nums cursor-pointer"
                title="Wallet Balance"
              >
                <Wallet className="w-4 h-4 text-[#D9A441]" />
                <span className="hidden sm:inline">₹{profile?.walletBalance ?? 0}</span>
              </button>

              <button
                type="button"
                onClick={() => (fbUser ? setView('profile') : signInWithGooglePopup())}
                className="h-9 px-3 rounded-xl bg-[#FAF6F0] text-[#3B0A18] hover:bg-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {fbUser ? (fbUser.displayName?.split(' ')[0] || 'Account') : 'Sign In'}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Location & Store Hours Row */}
          <div className="flex md:hidden items-center justify-between text-[11px] text-white/85">
            <label className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[#7CF0B0]" />
              <select
                value={locality.id}
                onChange={(e) => {
                  const next = PURNIA_LOCALITIES.find((l) => l.id === e.target.value);
                  if (next) setLocality(next);
                }}
                className="bg-transparent font-semibold text-white focus:outline-none"
              >
                {PURNIA_LOCALITIES.map((loc) => (
                  <option key={loc.id} value={loc.id} className="text-[#1F1215]">
                    {loc.name}, Purnia
                  </option>
                ))}
              </select>
            </label>
            <span className="text-[#F4D078] font-medium">{storeOpen ? t.openNow : t.closedNow}</span>
          </div>

          {/* Search Bar with Search & Microphone */}
          {(view === 'home' || view === 'categories') && (
            <div className="relative flex items-center bg-white rounded-2xl shadow-sm overflow-hidden">
              <Search className="w-5 h-5 text-[#6B1228] ml-4 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full h-12 px-3 text-sm text-[#1F1215] placeholder:text-[#8E7C81] focus:outline-none bg-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-semibold text-[#7A656B] px-2 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={toggleVoiceSearch}
                aria-label="Voice search"
                className={`w-11 h-12 flex items-center justify-center shrink-0 transition cursor-pointer ${
                  listening ? 'bg-[#871C36] text-white' : 'text-[#6B1228] hover:bg-[#FAF6F0]'
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            </div>
          )}
        </div>

        {/* Horizontal Shopping Categories Strip */}
        {(view === 'home' || view === 'categories') && (
          <div className="border-t border-white/10">
            <div className="max-w-7xl mx-auto px-4 md:px-6 flex items-center gap-2 overflow-x-auto no-scrollbar py-2.5">
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      if (view !== 'home' && view !== 'categories') setView('home');
                    }}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                      active
                        ? 'bg-[#D9A441] text-[#24060E] shadow-sm'
                        : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    {language === 'hi' ? cat.labelHi : cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 pt-5 pb-36 space-y-8">
        {view === 'home' && (
          <>
            {/* Hero Animated Brand Banner */}
            <section className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#24060E] via-[#4A0D1E] to-[#6B1228] text-[#FAF6F0] min-h-[260px] md:min-h-[330px] flex items-center shadow-lg">
              <img
                src={BRAND_IMAGES.hero}
                alt="Apna Basket Purnia fresh makhana, mangoes, spices and groceries"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-right opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#24060E] via-[#3B0A18]/85 to-transparent md:w-3/4" />

              <div className="relative z-10 p-6 md:p-10 max-w-xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-widest text-[#F4D078]">
                  {t.tagline} · Purnia, Bihar
                </p>
                <h1 className="font-display text-3xl md:text-5xl font-extrabold leading-[1.08] tracking-tight text-balance">
                  Fresh Essentials in 15 Minutes.
                </h1>
                <p className="text-sm md:text-base text-white/85 leading-relaxed max-w-md">
                  Shop straight from Line Bazaar, Bhatta Bazaar, Gulabbagh & Rambagh stores with live route tracking.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('favourites-section');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="h-11 px-6 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white text-sm font-bold shadow-md transition cursor-pointer"
                  >
                    Shop Deals Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('movies')}
                    className="h-11 px-5 rounded-xl bg-[#D9A441] hover:bg-[#e5b352] text-[#24060E] text-sm font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Film className="w-4 h-4" />
                    {t.movies}
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('map')}
                    className="h-11 px-5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs text-white text-sm font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <MapPin className="w-4 h-4 text-[#7CF0B0]" />
                    {t.liveMap}
                  </button>
                </div>
              </div>
            </section>

            {/* Promotional Announcement Marquee */}
            <div className="rounded-2xl bg-[#3B0A18] text-[#F4D078] overflow-hidden py-2.5 shadow-xs">
              <div className="animate-apna-marquee text-xs font-semibold tracking-wide flex gap-10 px-4">
                <span>{settings.announcementText}</span>
                <span>·</span>
                <span>UP TO 60% OFF on Purnia Makhana, Pantry Staples & Ayurvedic Care</span>
                <span>·</span>
                <span>Cash on Delivery & UPI Accepted</span>
                <span>·</span>
                <span>{settings.announcementText}</span>
                <span>·</span>
                <span>Har Zaroorat, Aapke Paas!</span>
              </div>
            </div>

            {/* Shopping Offer Cards: Top Deals, Snacks Corner, Drinks & Mixers, Get Ready, House Party */}
            <section className="space-y-4">
              <div className="flex items-end justify-between">
                <h2 className="font-display text-2xl font-bold text-[#24060E]">Curated Offers</h2>
                <button
                  type="button"
                  onClick={() => setView('categories')}
                  className="text-xs font-bold text-[#6B1228] hover:underline cursor-pointer"
                >
                  Browse all →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 md:gap-4">
                {OFFER_CARDS.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(card.category);
                      setSearchQuery(card.searchHint || '');
                      document.getElementById('favourites-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="group relative aspect-[4/3] rounded-2xl overflow-hidden text-left shadow-xs hover:shadow-md transition cursor-pointer"
                  >
                    <img
                      src={card.image}
                      alt={card.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#24060E]/92 via-[#24060E]/35 to-transparent" />
                    <div className="absolute top-2.5 left-2.5 bg-[#D9A441] text-[#24060E] text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                      {card.discount}
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <p className="font-display font-bold text-base leading-tight">
                        {language === 'hi' ? card.titleHi : card.title}
                      </p>
                      <p className="text-[11px] text-white/80 line-clamp-1">{card.subtitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Purnia Movie Tickets Highlight Strip */}
            <section className="rounded-3xl bg-gradient-to-r from-[#24060E] via-[#3B0A18] to-[#520F22] text-white p-5 md:p-6 space-y-4 shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F4D078] inline-flex items-center gap-1">
                    <Film className="w-3.5 h-3.5" />
                    Purnia Cinemas · Instant Digital Pass
                  </p>
                  <h2 className="font-display text-xl md:text-2xl font-extrabold">
                    {t.bookTickets}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('movies')}
                  className="px-4 py-2 rounded-xl bg-[#D9A441] text-[#24060E] text-xs font-bold hover:bg-[#e5b352] cursor-pointer"
                >
                  View All Shows →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {PURNIA_MOVIES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setView('movies')}
                    className="group relative rounded-2xl overflow-hidden bg-[#16040A] text-left cursor-pointer"
                  >
                    <div className="aspect-[2/3] w-full overflow-hidden">
                      <img
                        src={m.posterUrl}
                        alt={m.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                    <div className="absolute bottom-2.5 left-2.5 right-2.5">
                      <p className="font-display font-bold text-xs text-white truncate">
                        {language === 'hi' ? m.titleHi : m.title}
                      </p>
                      <p className="text-[10px] text-[#F4D078] font-semibold">
                        ★ {m.rating} · From ₹{m.basePrice}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* SHOP YOUR FAVOURITES Grid */}
            <section id="favourites-section" className="space-y-4 scroll-mt-40">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6B1228]">
                    {selectedCategory === 'All' ? 'Trending in Purnia' : selectedCategory}
                  </p>
                  <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#24060E]">
                    {t.shopFavourites}
                  </h2>
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="h-9 px-3 rounded-xl bg-white border border-[#E0D4C6] text-xs font-semibold text-[#3B0A18]"
                >
                  <option value="popular">Sort: Popular</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="discount">Biggest Discount</option>
                </select>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center">
                  <ShoppingBag className="w-8 h-8 text-[#9A878C] mx-auto mb-2" />
                  <p className="font-semibold text-[#1F1215]">No matching items found</p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                    }}
                    className="mt-3 text-xs font-bold text-[#0E7C47] hover:underline cursor-pointer"
                  >
                    Reset search & category filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
                  {filteredProducts.map((product) => {
                    const shop = shops.find((s) => s.id === product.shopId);
                    const eta = shop
                      ? estimateDelivery(shop.lat, shop.lng, locality.lat, locality.lng, shop.avgPrepMins)
                      : undefined;
                    return (
                      <ProductCard
                        key={product.id}
                        product={product}
                        qty={getQty(product.id)}
                        isWishlisted={wishlist.includes(product.id)}
                        language={language}
                        etaLabel={eta?.label}
                        isExpress={eta?.isExpress15}
                        onAdd={handleAdd}
                        onDecrement={handleDecrement}
                        onToggleWishlist={handleToggleWishlist}
                        onOpenDetail={setDetailProduct}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {view === 'order-again' && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#24060E]">Order Again & Wishlist</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {favouriteProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  qty={getQty(product.id)}
                  isWishlisted={wishlist.includes(product.id)}
                  language={language}
                  onAdd={handleAdd}
                  onDecrement={handleDecrement}
                  onToggleWishlist={handleToggleWishlist}
                  onOpenDetail={setDetailProduct}
                />
              ))}
            </div>
          </section>
        )}

        {view === 'categories' && (
          <section className="space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#24060E]">All Categories</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  qty={getQty(product.id)}
                  isWishlisted={wishlist.includes(product.id)}
                  language={language}
                  onAdd={handleAdd}
                  onDecrement={handleDecrement}
                  onToggleWishlist={handleToggleWishlist}
                  onOpenDetail={setDetailProduct}
                />
              ))}
            </div>
          </section>
        )}

        {view === 'orders' && (
          <OrdersView
            orders={orders}
            isSignedIn={Boolean(fbUser)}
            onSignIn={() => signInWithGooglePopup()}
            onReorder={(order) => {
              order.items.forEach((it) => {
                const match = products.find((p) => p.id === it.productId);
                if (match) handleAdd(match);
              });
              setCartOpen(true);
            }}
            onCancelOrder={handleCancelOrder}
            onSubmitComplaint={async ({ orderId, subject, message }) => {
              if (!fbUser) return;
              const now = new Date().toISOString();
              await setDoc(doc(db, 'complaints', `cmp-${Date.now()}`), {
                userId: fbUser.uid,
                customerName: profile?.displayName || fbUser.displayName || 'Customer',
                ...(orderId ? { orderId } : {}),
                subject,
                message,
                status: 'open',
                createdAt: now,
                updatedAt: now,
              });
            }}
          />
        )}

        {view === 'map' && (
          <section className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#24060E]">
                Purnia Live Shops & Express Radius
              </h2>
              <p className="text-sm text-[#6B5A5E]">
                Explore verified partner stores across Line Bazaar, Bhatta Bazaar, Gulabbagh & Rambagh.
              </p>
            </div>
            <PurniaMap
              shops={shops}
              customer={{ lat: locality.lat, lng: locality.lng, label: `${locality.name}, Purnia` }}
              heightClass="h-[460px]"
            />
          </section>
        )}

        {view === 'seller' && (
          <SellerPanel
            isSignedIn={Boolean(fbUser)}
            myShop={myShop}
            orders={orders}
            products={remoteProducts}
            alertPermission={alertPermission}
            onSignIn={() => signInWithGooglePopup()}
            onRegisterShop={async (payload) => {
              if (!fbUser) return;
              const now = new Date().toISOString();
              const shopId = `shop-${fbUser.uid.slice(0, 12)}`;
              await setDoc(doc(db, 'shops', shopId), {
                ownerId: fbUser.uid,
                ...payload,
                isOpen: true,
                approvedStatus: 'pending',
                commissionPercent: settings.defaultSellerCommissionPercent,
                avgPrepMins: 5,
                rating: 4.8,
                totalSales: 0,
                totalEarnings: 0,
                totalCommissionPaid: 0,
                createdAt: now,
                updatedAt: now,
              });
              showToast('Shop submitted for Admin approval!');
            }}
            onSaveProduct={async (payload, editId) => {
              const now = new Date().toISOString();
              const prodId = editId || `prod-${Date.now()}`;
              if (editId) {
                await updateDoc(doc(db, 'products', prodId), {
                  name: payload.name,
                  category: payload.category,
                  description: payload.description || '',
                  price: payload.price,
                  mrp: payload.mrp,
                  unit: payload.unit,
                  stock: payload.stock,
                  imageUrl: payload.imageUrl,
                  isActive: payload.isActive,
                  updatedAt: now,
                });
              } else {
                await setDoc(doc(db, 'products', prodId), {
                  ...payload,
                  createdAt: now,
                  updatedAt: now,
                });
              }
            }}
            onDeleteProduct={async (productId) => {
              await deleteDoc(doc(db, 'products', productId));
              showToast('Product removed.');
            }}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onEnableAlerts={handleEnableAlerts}
            onTestBellAlert={handleTestBellAlert}
          />
        )}

        {view === 'delivery' && (
          <DeliveryPanel
            isSignedIn={Boolean(fbUser)}
            myPartner={myPartner}
            orders={orders}
            onSignIn={() => signInWithGooglePopup()}
            onRegisterPartner={async (payload) => {
              if (!fbUser) return;
              const now = new Date().toISOString();
              await setDoc(doc(db, 'deliveryPartners', `dp-${fbUser.uid.slice(0, 12)}`), {
                ownerId: fbUser.uid,
                ...payload,
                isAvailable: true,
                approvedStatus: 'pending',
                commissionType: settings.defaultDeliveryCommissionType,
                commissionValue: settings.defaultDeliveryCommissionValue,
                walletBalance: 0,
                totalDeliveries: 0,
                totalEarned: 0,
                createdAt: now,
                updatedAt: now,
              });
              showToast('Delivery partner profile submitted for approval!');
            }}
            onAcceptDelivery={handleAcceptDelivery}
            onMarkPickedUp={handleMarkPickedUp}
            onMarkDelivered={handleMarkDelivered}
          />
        )}

        {view === 'movies' && (
          <MovieBookingView
            isSignedIn={Boolean(fbUser)}
            language={language}
            defaultName={profile?.displayName || fbUser?.displayName || ''}
            defaultPhone={profile?.phone || ''}
            bookings={movieBookings}
            onSignIn={() => signInWithGooglePopup()}
            onCreateBooking={async (payload) => {
              if (!fbUser) return;
              const now = new Date().toISOString();
              const bookingId = `mov-${Date.now()}`;
              await setDoc(doc(db, 'movieBookings', bookingId), {
                ...payload,
                userId: fbUser.uid,
                createdAt: now,
                updatedAt: now,
              });
              showToast(`Movie tickets booked! Pass #${payload.bookingCode}`);
            }}
            onCancelBooking={async (booking) => {
              await updateDoc(doc(db, 'movieBookings', booking.id), {
                status: 'cancelled',
                updatedAt: new Date().toISOString(),
              });
              showToast(`Ticket #${booking.bookingCode} cancelled.`);
            }}
          />
        )}

        {view === 'admin' && (
          <AdminPanel
            isAdmin={isAdmin}
            shops={shops}
            partners={partners}
            orders={orders}
            movieBookings={movieBookings}
            complaints={complaints}
            settings={settings}
            onApproveShop={async (shop, status) => {
              await updateDoc(doc(db, 'shops', shop.id), {
                approvedStatus: status,
                updatedAt: new Date().toISOString(),
              });
              showToast(`${shop.shopName} marked ${status}.`);
            }}
            onUpdateShopCommission={async (shop, commissionPercent) => {
              await updateDoc(doc(db, 'shops', shop.id), {
                commissionPercent,
                updatedAt: new Date().toISOString(),
              });
              showToast(`${shop.shopName} commission set to ${commissionPercent}%.`);
            }}
            onApprovePartner={async (partner, status) => {
              await updateDoc(doc(db, 'deliveryPartners', partner.id), {
                approvedStatus: status,
                updatedAt: new Date().toISOString(),
              });
              showToast(`${partner.name} marked ${status}.`);
            }}
            onUpdateSettings={async (next) => {
              await setDoc(doc(db, 'settings', 'platform'), next);
            }}
            onRefundOrder={async (order) => {
              await updateDoc(doc(db, 'orders', order.id), {
                status: 'refunded',
                paymentStatus: 'refunded',
                updatedAt: new Date().toISOString(),
              });
              showToast(`Order #${order.orderCode} refunded.`);
            }}
            onRefundMovieBooking={async (booking) => {
              await updateDoc(doc(db, 'movieBookings', booking.id), {
                status: 'refunded',
                paymentStatus: 'refunded',
                updatedAt: new Date().toISOString(),
              });
              showToast(`Movie booking #${booking.bookingCode} refunded.`);
            }}
            onResolveComplaint={async (complaint, adminReply) => {
              await updateDoc(doc(db, 'complaints', complaint.id), {
                status: 'resolved',
                adminReply,
                updatedAt: new Date().toISOString(),
              });
            }}
            onSeedCatalog={handleSeedCatalog}
          />
        )}

        {view === 'profile' && (
          <section className="max-w-3xl mx-auto space-y-6">
            <div className="bg-gradient-to-r from-[#24060E] to-[#6B1228] text-white rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold">
                  {fbUser ? fbUser.displayName || 'Customer' : 'Welcome to Apna Basket'}
                </h2>
                <p className="text-xs text-white/80 mt-0.5">
                  {fbUser ? fbUser.email : 'Sign in to access orders, wallet, seller, delivery & admin panels.'}
                </p>
              </div>
              {fbUser ? (
                <button
                  onClick={() => signOutUser()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  {t.signOut}
                </button>
              ) : (
                <button
                  onClick={() => signInWithGooglePopup()}
                  className="px-5 py-2.5 rounded-xl bg-[#FAF6F0] text-[#3B0A18] text-xs font-bold cursor-pointer"
                >
                  {t.signIn}
                </button>
              )}
            </div>

            <PWAInstallButton variant="card" />

            <div className="grid sm:grid-cols-2 gap-4">
              {[
                {
                  id: 'seller' as AppView,
                  title: t.sellerPanel,
                  sub: 'Shopkeeper orders, loud bell alerts, products & earnings',
                  icon: Store,
                  color: 'text-[#6B1228]',
                },
                {
                  id: 'delivery' as AppView,
                  title: t.deliveryPanel,
                  sub: 'Delivery requests, Purnia route map & wallet commission',
                  icon: Truck,
                  color: 'text-[#0E7C47]',
                },
                {
                  id: 'admin' as AppView,
                  title: t.adminPanel,
                  sub: 'Approvals, commissions, reports, refunds & catalog',
                  icon: Shield,
                  color: 'text-[#3B0A18]',
                },
                {
                  id: 'movies' as AppView,
                  title: t.bookTickets,
                  sub: 'Miraj, Fun Cinemas, Chitramandir & Rupbani seat booking',
                  icon: Film,
                  color: 'text-[#871C36]',
                },
                {
                  id: 'map' as AppView,
                  title: t.liveMap,
                  sub: 'Interactive map of Purnia partner stores & coverage',
                  icon: MapPin,
                  color: 'text-[#0E7C47]',
                },
              ].map(({ id, title, sub, icon: Icon, color }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  className="bg-white rounded-2xl p-5 border border-[#EAE0D5] text-left hover:border-[#6B1228]/40 hover:shadow-sm transition cursor-pointer flex items-start gap-3.5"
                >
                  <div className={`w-11 h-11 rounded-xl bg-[#FAF6F0] flex items-center justify-center shrink-0 ${color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-display font-bold text-base text-[#1F1215]">{title}</p>
                    <p className="text-xs text-[#6B5A5E] mt-0.5">{sub}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#EAE0D5] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-[#6B1228]" />
                <div>
                  <p className="font-bold text-sm text-[#1F1215]">Shopkeeper New Order Alert System</p>
                  <p className="text-xs text-[#6B5A5E]">
                    Permission: <strong className="capitalize">{alertPermission}</strong>
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleEnableAlerts}
                  className="px-3.5 py-2 rounded-xl bg-[#3B0A18] text-white text-xs font-bold cursor-pointer"
                >
                  {t.enableAlerts}
                </button>
                <button
                  onClick={handleTestBellAlert}
                  className="px-3.5 py-2 rounded-xl bg-[#D9A441] text-[#24060E] text-xs font-bold cursor-pointer"
                >
                  {t.testBell}
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#EAE0D5] flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F1215]">
                <Heart className="w-4 h-4 text-[#871C36]" />
                {t.wishlist} ({wishlist.length})
              </span>
              <button
                onClick={() => setView('order-again')}
                className="text-xs font-bold text-[#0E7C47] hover:underline cursor-pointer"
              >
                View saved items →
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Floating Green View Cart Button (above bottom navigation) */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-20 inset-x-0 z-40 px-4 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="pointer-events-auto w-full max-w-md h-14 px-5 rounded-2xl bg-[#0E7C47] hover:bg-[#095B33] text-white shadow-xl flex items-center justify-between transition transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-white/85 tabular-nums">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'}
                </p>
                <p className="text-sm font-extrabold tabular-nums">₹{cartTotal}</p>
              </div>
            </div>
            <span className="text-sm font-bold tracking-wide">{t.viewCart} →</span>
          </button>
        </div>
      )}

      {/* Floating Rounded Bottom Navigation Bar */}
      <nav className="fixed bottom-3 inset-x-0 z-30 px-4 pb-safe pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-lg bg-[#24060E]/95 backdrop-blur-md text-white rounded-3xl px-2 py-2 shadow-2xl border border-white/10 grid grid-cols-5 items-center">
          {[
            { id: 'home' as AppView, label: t.home, icon: Home },
            { id: 'order-again' as AppView, label: t.orderAgain, icon: RefreshCcw },
            { id: 'categories' as AppView, label: t.categories, icon: LayoutGrid },
            { id: 'orders' as AppView, label: t.orders, icon: Package },
            { id: 'profile' as AppView, label: t.profile, icon: UserIcon },
          ].map(({ id, label, icon: Icon }) => {
            const active =
              view === id ||
              (id === 'profile' && ['seller', 'delivery', 'admin', 'map', 'movies'].includes(view));
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition cursor-pointer ${
                  active ? 'text-[#D9A441] bg-white/10' : 'text-white/75 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap truncate max-w-full px-1">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={detailProduct}
        shop={detailShop}
        qty={detailProduct ? getQty(detailProduct.id) : 0}
        isWishlisted={detailProduct ? wishlist.includes(detailProduct.id) : false}
        language={language}
        etaLabel={detailEta.label}
        distanceKm={detailEta.distanceKm}
        isExpress15={detailEta.isExpress15}
        onClose={() => setDetailProduct(null)}
        onAdd={handleAdd}
        onDecrement={handleDecrement}
        onToggleWishlist={handleToggleWishlist}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        shops={shops}
        settings={settings}
        locality={locality}
        language={language}
        isSignedIn={Boolean(fbUser)}
        defaultName={profile?.displayName || fbUser?.displayName || ''}
        defaultPhone={profile?.phone || ''}
        defaultAddress={profile?.defaultAddress || ''}
        placingOrder={placingOrder}
        onClose={() => setCartOpen(false)}
        onAdd={handleAdd}
        onDecrement={handleDecrement}
        onRemove={handleRemove}
        onSelectLocality={setLocality}
        onSignIn={() => signInWithGooglePopup()}
        onPlaceOrder={handlePlaceOrder}
      />

      <NewOrderAlertModal
        order={ringingOrder}
        language={language}
        onReplaySound={(order) =>
          playBellAndVoiceAlert({
            orderCode: order.orderCode,
            customerName: order.customerName,
            totalAmount: order.totalAmount,
            language: 'hi',
          })
        }
        onAccept={async (order) => {
          stopLoopingOrderBell();
          setRingingOrder(null);
          if (order.id !== 'preview-bell') {
            await handleUpdateOrderStatus(order, 'accepted');
          } else {
            showToast('Preview alert accepted! Real incoming orders update status automatically.');
          }
        }}
        onMute={() => stopLoopingOrderBell()}
        onClose={() => {
          stopLoopingOrderBell();
          setRingingOrder(null);
        }}
      />

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] bg-[#24060E] text-[#FAF6F0] px-5 py-2.5 rounded-2xl text-xs font-semibold shadow-xl border border-[#D9A441]/40">
          {toast}
        </div>
      )}
    </div>
  );
}
