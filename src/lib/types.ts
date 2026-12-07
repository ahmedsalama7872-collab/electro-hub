export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  image: string;
  images: string[];
  price: number;
  old: number | null;
  /** The review average once the product has reviews, otherwise the curated rating. */
  rating: number;
  /** How many reviews the rating is based on. Absent on older payloads. */
  reviewCount?: number;
  stock: number;
  stockStatus: string;
  priceStatus: string;
  tag: string;
  features: string[];
};
export type CartItem = {
  id: string;
  quantity: number;
  product: Product;
};
export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "user" | "admin";
  createdAt: string;
};
export type Category = { name: string; count: number };
export type Brand = { name: string; count: number };
export type CartLine = { productId: string; count: number; product: Product };
export type ShippingAddress = { details: string; phone: string; city: string };
export type Order = {
  id: string;
  items: Array<{
    productId: string;
    name: string;
    image: string;
    price: number;
    count: number;
  }>;
  shippingAddress: ShippingAddress;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
};
export type ProductPage = {
  items: Product[];
  metadata: {
    currentPage: number;
    numberOfPages: number;
    limit: number;
    total: number;
  };
};
export type Recommendation = {
  productId: string;
  name: string;
  image: string;
  price: number;
  category: string;
  brand: string;
  reason: string;
};
export type ChatMessage = { role: "user" | "assistant"; content: string };
export type ChatProduct = {
  productId: string;
  name: string;
  image: string;
  price: number;
};
export type ChatResponse = {
  reply: string;
  products: ChatProduct[];
  quickReplies: string[];
};
export type UserAnalytics = {
  userId: string;
  name: string;
  email: string;
  totalEvents: number;
  views: number;
  cartAdds: number;
  purchases: number;
  revenue: number;
  lastActiveAt: string;
  topProducts: Array<{ productId: string; name: string; count: number }>;
  topCategories: Array<{ category: string; count: number }>;
  topSearchTerms: Array<{ term: string; count: number }>;
};

export const ORDER_STATUSES = [
  "placed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type AdminOrder = {
  id: string;
  status: OrderStatus;
  createdAt: string;
  items: Order["items"];
  itemCount: number;
  subtotal: number;
  shipping: number;
  total: number;
  shippingAddress: ShippingAddress;
  customer: { id: string; name: string; email: string; phone: string } | null;
};

export type AdminOrderSummary = {
  ordersToday: number;
  revenueToday: number;
  openOrders: number;
  totalOrders: number;
  lastOrderAt: string | null;
};

export type AdminOrdersResponse = {
  orders: AdminOrder[];
  summary: AdminOrderSummary;
  windowStart: string;
  serverTime: string;
};
export type Review = {
  id: string;
  rating: number;
  comment: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  /** True when the signed-in visitor wrote this review. */
  mine: boolean;
  /** Where the review photo is served from, or null when there is none. */
  photoUrl: string | null;
};
export type ReviewSummary = { average: number; count: number };
export type ProductReviews = { summary: ReviewSummary; reviews: Review[] };
