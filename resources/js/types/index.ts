export type ProductBadge = "Best Seller" | "New" | "Limited Edition" | "Sale";

export type ProductCategory = "Wax Melts" | "Candles" | "Wax Burners" | "Gift Sets" | "Tealights";

export interface ScentVariant {
  id: string;
  name: string;
  description?: string;
  available?: boolean;
  priceAdjustment?: number;
  image?: string;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  price: number;
  originalPrice?: number;
  /** Percentage discount applied from the admin panel (0–100). */
  discountPercent?: number;
  rating: number;
  reviews: number;
  badge?: ProductBadge;
  image: string;
  images?: string[];
  description: string;
  notes: {
    top: string[];
    heart: string[];
    base: string[];
  };
  availableScents?: ScentVariant[];
  burnTime?: string;
  ingredients: string;
  howToUse: string;
  safety: string;
  inStock: boolean;
  stockQuantity?: number | null;
  viewsCount?: number;
  collections: string[];
  featured?: boolean;
  isBox?: boolean;
  boxItemsCount?: number | null;
  allowCustomerNotes?: boolean;
  customerNotesPlaceholder?: string;
}

export type FAQIcon = "flame" | "sparkles" | "help";

export interface FAQItem {
  id: string;
  titleEn: string;
  titleAr: string;
  stepsEn: string[];
  stepsAr: string[];
  icon?: FAQIcon;
  displayOrder?: number;
  visible?: boolean;
}

export interface CategoryCardItem {
  id: string;
  name: string;
  copy: string;
  image: string;
  /** Stable identifier used for shop filtering and deep links (e.g. "wax-melts"). */
  slug?: string;
  /** Archived categories stay in the admin (restorable) but disappear from the storefront. */
  archived?: boolean;
}

export interface Collection {
  id: string;
  slug: string;
  name: string;
  type: "Core" | "Seasonal" | "Festival";
  description: string;
  image: string;
  accent: string;
  productSlugs: string[];
  visible: boolean;
  displayOrder: number;
}

export interface CartItem {
  product: Product;
  selectedScent?: string;
  note?: string;
  quantity: number;
}

export interface CustomerAddress {
  governorate: string;
  city: string;
  district: string;
  streetAddress: string;
}

export interface CustomerContact {
  email: string;
  firstName: string;
  lastName: string;
  primaryPhone: string;
  secondaryPhone?: string;
}

export type PaymentMethod = "visa" | "instapay" | "vodafone";

export interface CheckoutFormData {
  contact: CustomerContact;
  address: CustomerAddress;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export interface UserAccount {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  orders?: Order[];
}

export interface OrderItemDetail {
  productId: number;
  productName: string;
  selectedScent?: string;
  customerNote?: string;
  quantity: number;
  unitPrice: number;
  image?: string;
}

export type OrderStatus = "Pending" | "Preparing" | "Shipped" | "Delivered" | "Cancelled";

export interface Order {
  id: string;
  /** المعرّف الرقمي في الـDB (للعمليات عبر الـAPI — لا يُعرض). */
  dbId?: number;
  customer: string;
  email?: string;
  phone?: string;
  secondaryPhone?: string;
  governorate?: string;
  city?: string;
  district?: string;
  streetAddress?: string;
  date: string;
  status: OrderStatus;
  total: number;
  discount?: number;
  notes?: string;
  items: number;
  paymentMethod?: PaymentMethod;
  paymentStatus?: string;
  /** Screenshot source: local preview (data URL) أو storage path من الـAPI. */
  paymentScreenshot?: string;
  /** معرّف سجل الدفع (لعرض الإثبات عبر endpoint الأدمن المحمي). */
  paymentId?: number;
  orderedItems?: OrderItemDetail[];
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  orders: number;
  spent: number;
}

export type ReviewStatus = "Pending" | "Approved" | "Hidden";

export interface Review {
  id: string;
  author: string;
  product: string;
  productId?: number;
  rating: number;
  status: ReviewStatus;
  body: string;
  date: string;
}

export type NoteColor = "yellow" | "pink" | "green" | "blue" | "purple";

export interface Note {
  id: string;
  title: string;
  description: string;
  date: string;
  color: NoteColor;
  pinned: boolean;
  archived: boolean;
}

export interface Scent {
  id: string;
  name: string;
  description?: string;
  active: boolean;
}

export interface Discount {
  id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  expiresAt?: string;
  usageLimit?: number;
  usedCount: number;
  minOrder?: number;
  appliesTo: "all" | "products" | "collections";
  productIds: number[];
  collectionIds: string[];
  active: boolean;
}

export interface GovernorateDelivery {
  id: string;
  name: string;
  cost: number;
  /** الاسم الإنجليزي (يُرسل في الـCheckout لمطابقة جدول المحافظات). */
  nameEn?: string;
}

export interface StoreSettings {
  contact: {
    phone: string;
    whatsapp: string;
    instagram: string;
    facebook: string;
    tiktok: string;
    notificationEmail?: string;
  };
  delivery: {
    defaultShippingCost: number;
    freeShippingAbove?: number;
    governorates: GovernorateDelivery[];
  };
  payment: {
    instapay: boolean;
    vodafone: boolean;
    instapayHandle?: string;
    vodafoneNumber?: string;
  };
  homepage: {
    bannerImage: string;
    heading: string;
    description: string;
  };
  policies: {
    privacy: string;
    refund: string;
    shipping: string;
    terms: string;
  };
  mail?: {
    host: string;
    port: number;
    encryption: "ssl" | "tls" | "none";
    username: string;
    password?: string;
    hasPassword?: boolean;
    fromAddress: string;
    fromName: string;
    notificationEmail: string;
  };
}
