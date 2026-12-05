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
  rating: number;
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
