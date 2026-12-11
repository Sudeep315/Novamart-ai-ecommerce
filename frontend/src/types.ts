export interface User {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  avatarColor?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  product_count?: number;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  categorySlug: string;
  categoryId: string;
  brand: string;
  price: number;
  originalPrice: number | null;
  stock: number;
  imageUrl: string;
  gallery: string[];
  tags: string[];
  specs: Record<string, string>;
  rating: number;
  reviewCount: number;
  salesCount: number;
  featured: boolean;
  aiScore?: number;
  matchReason?: string;
  reason?: string;
}

export interface Review {
  id: string;
  author_name: string;
  rating: number;
  title: string;
  comment: string;
  verified_purchase: boolean;
  created_at: string;
}

export interface AISentiment {
  sentiment_label: string;
  sentiment_score: number;
  summary: string;
  highlights: string[];
  concerns: string[];
}

export interface CartItem {
  id: string;
  productId: string;
  title: string;
  brand: string;
  category: string;
  price: number;
  originalPrice: number | null;
  imageUrl: string;
  stock: number;
  quantity: number;
  lineTotal: number;
}

export interface CartSummary {
  cartId: string;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  shippingAmount: number;
  taxAmount: number;
  totalAmount: number;
  appliedCoupon: { code: string; discountPercent: number } | null;
}

export interface OrderItem {
  id: string;
  productId: string;
  title: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotal: number;
  discountAmount: number;
  shippingAmount: number;
  taxAmount: number;
  totalAmount: number;
  couponCode: string | null;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  createdAt: string;
  items: OrderItem[];
}

export interface PricingInsight {
  product_id: string;
  title: string;
  current_price: number;
  suggested_price: number;
  action: string;
  confidence: number;
  rationale: string;
}

export interface AdminDashboardData {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    paidOrders: number;
    totalCustomers: number;
    lowStockCount: number;
    totalProducts: number;
  };
  infra: {
    database: string;
    cache: { mode: string; keys: number };
  };
  categoryBreakdown: { category: string; revenue: number; units: number }[];
  lowStockProducts: Product[];
  recentOrders: {
    id: string;
    order_number: string;
    status: string;
    payment_status: string;
    totalAmount: number;
    created_at: string;
    customer_name: string;
    customer_email: string;
  }[];
  aiPricingInsights: PricingInsight[];
}
