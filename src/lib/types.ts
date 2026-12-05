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
export type CartItem = { id: string; quantity: number };
export type User = { name: string; email: string; role: "customer" | "admin" };
