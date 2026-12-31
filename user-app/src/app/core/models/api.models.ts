export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface Paged<T> {
  items: T[];
  totalCount: number;
  page: number;
  limit: number;
  pages: number;
  [extra: string]: any;
}

export interface Address {
  _id: string;
  type: 'Home' | 'Work' | 'Other';
  name?: string;
  fullAddress: string;
  city?: string;
  taluka?: string;
  district?: string;
  state?: string;
  zipCode?: string;
  phoneNumber?: string;
  isDefault: boolean;
}

export interface User {
  _id: string;
  mobileNumber: string;
  name?: string;
  email?: string;
  profileImage?: string;
  gender?: string;
  dateOfBirth?: string;
  addresses: Address[];
  preferences: { language: string; theme: string; pushNotifications: boolean; emailNotifications: boolean; smsNotifications: boolean; whatsappNotifications: boolean };
  currentActiveSellerId?: string;
  tahsilId?: any;
}

export interface Shop {
  _id: string;
  shopName: string;
  ownerName?: string;
  shopImage?: string;
  shopAddress?: string;
  rating: number;
  ratingCount: number;
  tahsil?: string;
  tahsilId?: any;
  mobileNumber?: string;
  delivery?: boolean;
  deliveryCharge?: number;
  freeDeliveryAbove?: number;
  cod?: boolean;
}

export interface SpecField {
  key: string;
  label: string;
  type: 'text' | 'select';
  required: boolean;
  options?: string[];
  placeholder?: string;
}

export interface CategorySpec {
  sizeRequired: boolean;
  sizeLabel: string;
  sizePresets: string[];
  colorRequired: boolean;
  colorLabel: string;
  colorPresets: string[];
  sizeGuideType?: 'footwear' | 'apparel' | null;
  fields: SpecField[];
}

export interface Product {
  _id: string;
  name: string;
  description?: string;
  images: string[];
  videos?: string[];
  mrp?: number;
  sellingPrice: number;
  gstRate: number;
  gstAmount: number;
  finalPrice: number;
  stock: number;
  rating: number;
  ratingCount: number;
  soldCount: number;
  categoryId?: any;
  subCategoryId?: any;
  sellerId: string;
  inStock: boolean;
  inWishlist: boolean;
  discountPercent: number;
  available?: boolean;
  inCart?: number;
  // Colour / size combinations (only active ones are sent)
  hasVariants?: boolean;
  colors?: string[];
  sizes?: string[];
  variants?: Variant[];
  attributes?: Record<string, string>;
  categorySpec?: CategorySpec;
  inCartByVariant?: Record<string, number>;
}

export interface Variant {
  _id: string;
  color: string;
  size: string;
  label: string;
  sellingPrice: number;
  mrp?: number;
  gstAmount: number;
  finalPrice: number;
  stock: number;
  images: string[];
  isActive: boolean;
}

export interface CartLine {
  productId: string;
  variantId?: string | null;
  variantLabel?: string;
  name: string;
  image?: string;
  quantity: number;
  price: number;
  mrp?: number;
  gstRate: number;
  gstAmount: number;
  finalPrice: number;
  lineTotal: number;
  stock: number;
  problem: string | null;
}

export interface CartData {
  sellerId?: string;
  shopName?: string;
  items: CartLine[];
  options: { delivery: boolean; deliveryCharge: number; freeDeliveryAbove: number; cod: boolean; online: boolean } | null;
  totals: { itemCount: number; subtotal: number; gst: number; itemsTotal: number; deliveryCharge: number; total: number; savings: number };
  canCheckout: boolean;
  cartCleared?: boolean;
}
