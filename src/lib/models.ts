import type { Binary, ObjectId } from "mongodb";
import type { OrderStatus, Product } from "@/lib/types";

export type ProductDocument = Product & { _id: string; searchText?: string };
export type CategoryDocument = { _id: string; name: string; count: number };
export type BrandDocument = { _id: string; name: string; count: number };
export type UserDocument = {
  _id: ObjectId;
  name: string;
  email: string;
  password: string;
  phone: string;
  role?: "user" | "admin";
  createdAt: Date;
};
export type PublicUser = Omit<UserDocument, "_id" | "password" | "role"> & {
  id: string;
  role: "user" | "admin";
};
export type CartLine = { productId: string; count: number };
export type CartDocument = {
  _id: ObjectId;
  userId: ObjectId;
  items: CartLine[];
  updatedAt: Date;
};
export type WishlistDocument = {
  _id: ObjectId;
  userId: ObjectId;
  items: string[];
  updatedAt: Date;
};
export type ShippingAddress = { details: string; phone: string; city: string };
export type OrderLine = {
  productId: string;
  name: string;
  image: string;
  price: number;
  count: number;
};
export type OrderDocument = {
  _id: ObjectId;
  userId: ObjectId;
  items: OrderLine[];
  shippingAddress: ShippingAddress;
  subtotal: number;
  shipping: number;
  total: number;
  /** Fulfilment status. Orders created before the field existed read as "placed". */
  status?: OrderStatus;
  statusUpdatedAt?: Date;
  statusUpdatedBy?: ObjectId;
  createdAt: Date;
};
export type EventDocument = {
  _id: ObjectId;
  productId?: string;
  type: "view" | "cart" | "purchase" | "search" | "wishlist";
  userId: ObjectId | null;
  /** Set instead of userId when a signed-out visitor did the action. */
  guestId?: string | null;
  ts: Date;
  term?: string;
  resultCount?: number;
  /** The products a search returned, best match first. */
  productIds?: string[];
  /** Whether a wishlist event added or removed the product. */
  action?: "add" | "remove";
};
export type ReviewPhoto = {
  contentType: string;
  byteSize: number;
  updatedAt: Date;
  data: Binary;
};
export type ReviewDocument = {
  _id: ObjectId;
  productId: string;
  userId: ObjectId;
  /** Whole stars, 1 to 5. */
  rating: number;
  comment: string;
  /** The author's display name as it was when the review was written. */
  authorName: string;
  createdAt: Date;
  updatedAt: Date;
  /** The optional photo the author attached. */
  photo?: ReviewPhoto;
};
