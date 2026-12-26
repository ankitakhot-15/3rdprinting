export type UserRole = 'customer' | 'admin' | 'super_admin';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Printing'
  | 'Ready to Ship'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';

export type InquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Quotation Sent'
  | 'Approved'
  | 'In Production'
  | 'Completed'
  | 'Rejected';

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  mustChangePassword?: boolean;
  addresses: SavedAddress[];
  createdAt: string;
  orderCount?: number;
  totalSpent?: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  active: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  categoryName?: string;
  description: string;
  regularPrice: number;
  sellingPrice: number;
  stock: number;
  material: string;
  dimensions: string;
  weight: string;
  productionTime: string;
  colors: string[];
  sizes: string[];
  images: string[];
  featured: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  active: boolean;
  isSample?: boolean;
  reviewCount?: number;
  averageRating?: number | null;
  createdAt: string;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  slug: string;
  image: string;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  stock: number;
  selectedColor: string;
  selectedSize: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  notes?: string;
}

export interface Order {
  id: string;
  userId?: string;
  customerEmail?: string;
  items?: OrderItem[];
  subtotal?: number;
  discount?: number;
  couponCode?: string;
  shipping?: number;
  total?: number;
  paymentMethod?: 'razorpay' | 'cod';
  paymentStatus: PaymentStatus;
  paymentId?: string;
  status: OrderStatus;
  trackingNumber?: string;
  trackingCarrier?: string;
  shippingAddress?: ShippingAddress;
  statusHistory: { status: OrderStatus; note: string; at: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Inquiry {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  productType: string;
  productName: string;
  dimensions: string;
  preferredColor: string;
  quantity: number;
  material: string;
  description: string;
  referenceImage?: string;
  attachments?: { url: string; name: string; isImage: boolean }[];
  pincode: string;
  status: InquiryStatus;
  quotationAmount?: number;
  internalNotes?: string;
  convertedOrderId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Offer {
  id: string;
  title: string;
  description: string;
  bannerImage?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  couponCode: string;
  minPurchase: number;
  maxDiscount: number;
  productId?: string;
  startDate: string;
  expiryDate: string;
  active: boolean;
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface BannerContent {
  announcementText: string;
  announcementActive: boolean;
  heroHeading: string;
  heroSubtitle: string;
  heroImage: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
  customSectionTitle: string;
  customSectionSubtitle: string;
  customSectionImage: string;
  aboutHeading: string;
  aboutBody: string;
  instagramGallery: { image: string; caption: string; link: string }[];
}

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  email: string;
  address: string;
  instagramUrl: string;
  shippingCharge: number;
  freeShippingThreshold: number;
  codEnabled: boolean;
  shippingPolicy: string;
  refundPolicy: string;
  privacyPolicy: string;
}
