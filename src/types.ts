export type UserRole = 'customer' | 'seller' | 'delivery' | 'admin';

export type Language = 'en' | 'hi';

export type ProductCategory =
  | 'Fashion'
  | 'Winter'
  | 'Electronics'
  | 'Beauty'
  | 'Gifting'
  | 'Grocery';

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'packing'
  | 'ready'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export type PaymentMethod = 'UPI' | 'CARD' | 'RAZORPAY' | 'COD';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type AppView =
  | 'home'
  | 'order-again'
  | 'categories'
  | 'orders'
  | 'profile'
  | 'seller'
  | 'delivery'
  | 'admin'
  | 'map'
  | 'movies';

export interface PlatformSettings {
  baseDeliveryFee: number;
  freeDeliveryThreshold: number;
  defaultSellerCommissionPercent: number;
  defaultDeliveryCommissionType: 'fixed' | 'percent';
  defaultDeliveryCommissionValue: number;
  storeOpenHour: number;
  storeCloseHour: number;
  isStoreOpenOverride?: boolean;
  announcementText?: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  walletBalance: number;
  language: Language;
  locality?: string;
  defaultAddress?: string;
  lat?: number;
  lng?: number;
  fcmToken?: string;
  wishlist?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Shop {
  id: string;
  ownerId: string;
  ownerName: string;
  shopName: string;
  locality: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  isOpen: boolean;
  approvedStatus: 'pending' | 'approved' | 'rejected';
  commissionPercent: number;
  avgPrepMins: number;
  rating?: number;
  totalSales: number;
  totalEarnings: number;
  totalCommissionPaid: number;
  fcmToken?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  shopId: string;
  ownerId: string;
  shopName: string;
  name: string;
  nameHi?: string;
  category: ProductCategory;
  brand?: string;
  description?: string;
  price: number;
  mrp: number;
  unit: string;
  stock: number;
  imageUrl: string;
  offerTag?: string;
  rating?: number;
  isFavourite?: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  qty: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  unit: string;
  price: number;
  mrp: number;
  qty: number;
  imageUrl: string;
}

export interface DeliveryPartner {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  vehicleType: 'Bike' | 'Scooter' | 'E-Rickshaw' | 'Cycle';
  vehicleNumber?: string;
  locality: string;
  lat?: number;
  lng?: number;
  isAvailable: boolean;
  approvedStatus: 'pending' | 'approved' | 'rejected';
  commissionType: 'fixed' | 'percent';
  commissionValue: number;
  walletBalance: number;
  totalDeliveries: number;
  totalEarned: number;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerLocality?: string;
  customerLat: number;
  customerLng: number;
  shopId: string;
  shopOwnerId: string;
  shopName: string;
  shopAddress?: string;
  shopLat: number;
  shopLng: number;
  deliveryPartnerId?: string;
  deliveryPartnerOwnerId?: string;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string;
  commissionPercent: number;
  adminCommission: number;
  sellerEarning: number;
  deliveryCommission: number;
  status: OrderStatus;
  cancelReason?: string;
  etaMinutes: number;
  distanceKm: number;
  isExpress15: boolean;
  alertAcknowledged: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerTransaction {
  id: string;
  userId: string;
  orderId: string;
  role: UserRole;
  type: 'sale_earning' | 'admin_commission' | 'delivery_commission' | 'wallet_credit' | 'refund';
  amount: number;
  description: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  userId: string;
  customerName: string;
  orderId?: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurniaLocality {
  id: string;
  name: string;
  nameHi: string;
  lat: number;
  lng: number;
  pincode: string;
}

export type SeatTier = 'Silver' | 'Gold' | 'Recliner';
export type MovieBookingStatus = 'confirmed' | 'cancelled' | 'refunded';

export interface MovieItem {
  id: string;
  title: string;
  titleHi: string;
  language: string;
  genre: string;
  duration: string;
  certificate: 'U' | 'U/A' | 'A';
  rating: number;
  formats: string[];
  posterUrl: string;
  synopsis: string;
  basePrice: number;
}

export interface CinemaHall {
  id: string;
  name: string;
  locality: string;
  address: string;
  screens: string[];
  showtimes: string[];
}

export interface MovieBooking {
  id: string;
  bookingCode: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  movieId: string;
  movieTitle: string;
  posterUrl: string;
  cinemaId: string;
  cinemaName: string;
  cinemaAddress: string;
  showDate: string;
  showTime: string;
  format: string;
  seats: string[];
  seatTier: SeatTier;
  ticketSubtotal: number;
  convenienceFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string;
  status: MovieBookingStatus;
  createdAt: string;
  updatedAt: string;
}
