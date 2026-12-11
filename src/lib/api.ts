import { getGuestId } from "@/lib/guest";
import type {
  AdminOrdersResponse,
  Brand,
  ChatMessage,
  ChatResponse,
  CartLine,
  Category,
  Order,
  OrderStatus,
  Product,
  ProductPage,
  ProductReviews,
  Recommendation,
  Review,
  ShippingAddress,
  User,
} from "@/lib/types";

type Envelope<T> = { results: number; data: T };
type ProductQuery = {
  keyword?: string;
  category?: string;
  brand?: string;
  page?: number;
  limit?: number;
  sort?: string;
};
type Credentials = { email: string; password: string };
type SignupDetails = Credentials & { name: string; phone: string };
type OrderResult = { order: Order };
type CartResult = { items: CartLine[] };
type WishlistResult = { items: Product[] };
type ReviewInput = { rating: number; comment: string };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  // A signed-out visitor still gets recommendations from their own browsing.
  const guestId = getGuestId();
  if (guestId) headers.set("x-guest-id", guestId);
  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.message === "string"
        ? payload.message
        : "The request could not be completed.";
    throw new ApiError(message, response.status);
  }
  if (!isRecord(payload) || !("data" in payload)) {
    throw new ApiError("The server returned an invalid response.", 502);
  }
  return payload.data as T;
}

function json(method: string, data?: unknown): RequestInit {
  return {
    method,
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  };
}

export async function getProducts(
  query: ProductQuery = {},
  signal?: AbortSignal,
): Promise<ProductPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return request<ProductPage>(`/api/products${suffix}`, { signal });
}

export async function createProduct(product: Omit<Product, "id"> & { id: string }): Promise<Product> {
  const data = await request<{ product: Product }>("/api/products", json("POST", product));
  return data.product;
}

export async function updateProduct(id: string, changes: Partial<Omit<Product, "id">>): Promise<Product> {
  const data = await request<{ product: Product }>(`/api/products/${encodeURIComponent(id)}`, json("PATCH", changes));
  return data.product;
}

export async function deleteProduct(id: string): Promise<void> {
  await request<{ deleted: boolean }>(`/api/products/${encodeURIComponent(id)}`, json("DELETE"));
}

export async function getProduct(id: string): Promise<Product> {
  const data = await request<{ product: Product }>(
    `/api/products/${encodeURIComponent(id)}`,
  );
  return data.product;
}

export async function getCategories(): Promise<Category[]> {
  return request<Category[]>("/api/categories");
}

export async function getBrands(): Promise<Brand[]> {
  return request<Brand[]>("/api/brands");
}

export async function signUp(details: SignupDetails): Promise<User> {
  const data = await request<{ user: User }>("/api/auth/signup", {
    ...json("POST", details),
  });
  return data.user;
}

export async function signIn(credentials: Credentials): Promise<User> {
  const data = await request<{ user: User }>("/api/auth/signin", {
    ...json("POST", credentials),
  });
  return data.user;
}

export async function signOut(): Promise<void> {
  await request<{ signedOut: boolean }>("/api/auth/signout", json("POST"));
}

export async function getMe(): Promise<User> {
  const data = await request<{ user: User }>("/api/auth/me");
  return data.user;
}

export async function getCart(): Promise<CartLine[]> {
  const data = await request<CartResult>("/api/cart");
  return data.items;
}

export async function addToCart(productId: string): Promise<CartLine[]> {
  const data = await request<CartResult>("/api/cart", {
    ...json("POST", { productId }),
  });
  return data.items;
}

export async function updateCartItem(
  productId: string,
  count: number,
): Promise<CartLine[]> {
  const data = await request<CartResult>(
    `/api/cart/${encodeURIComponent(productId)}`,
    json("PUT", { count }),
  );
  return data.items;
}

export async function removeCartItem(productId: string): Promise<CartLine[]> {
  const data = await request<CartResult>(
    `/api/cart/${encodeURIComponent(productId)}`,
    json("DELETE"),
  );
  return data.items;
}

export async function getWishlist(): Promise<Product[]> {
  const data = await request<WishlistResult>("/api/wishlist");
  return data.items;
}

export async function addToWishlist(productId: string): Promise<Product[]> {
  const data = await request<WishlistResult>("/api/wishlist", {
    ...json("POST", { productId }),
  });
  return data.items;
}

export async function removeFromWishlist(
  productId: string,
): Promise<Product[]> {
  const data = await request<WishlistResult>(
    `/api/wishlist/${encodeURIComponent(productId)}`,
    json("DELETE"),
  );
  return data.items;
}

export async function createOrder(
  shippingAddress: ShippingAddress,
): Promise<Order> {
  const data = await request<OrderResult>("/api/orders", {
    ...json("POST", { shippingAddress }),
  });
  return data.order;
}

export async function getOrders(): Promise<Order[]> {
  const data = await request<{ orders: Order[] }>("/api/orders");
  return data.orders;
}

export async function track(
  type: "view" | "cart" | "purchase" | "wishlist",
  productId: string,
  action?: "add" | "remove",
): Promise<void> {
  await request<{ event: { id: string } }>(
    "/api/events",
    json("POST", { productId, type, ...(action ? { action } : {}) }),
  );
}

export async function trackSearch(
  term: string,
  resultCount: number,
  productIds: string[] = [],
): Promise<void> {
  await request<{ skipped?: boolean }>(
    "/api/events",
    json("POST", {
      type: "search",
      term,
      resultCount,
      ...(productIds.length ? { productIds } : {}),
    }),
  );
}

export async function getAdminAnalytics(): Promise<
  import("@/lib/types").UserAnalytics[]
> {
  return request<import("@/lib/types").UserAnalytics[]>(
    "/api/admin/analytics",
  );
}

export async function getAdminOrders(limit = 25): Promise<AdminOrdersResponse> {
  const params = new URLSearchParams({
    limit: String(limit),
    tzOffset: String(new Date().getTimezoneOffset()),
  });
  return request<AdminOrdersResponse>(`/api/admin/orders?${params.toString()}`);
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<{ id: string; status: OrderStatus }> {
  const data = await request<{ order: { id: string; status: OrderStatus } }>(
    `/api/admin/orders/${encodeURIComponent(id)}`,
    json("PATCH", { status }),
  );
  return data.order;
}

export async function getRecommendations(
  limit = 8,
): Promise<Recommendation[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  const data = await request<{ items: Recommendation[] }>(
    `/api/recommendations?${params.toString()}`,
  );
  return data.items;
}

export async function sendChatMessage(
  message: string,
  history: ChatMessage[],
): Promise<ChatResponse> {
  return request<ChatResponse>(
    "/api/chat",
    json("POST", { message, history }),
  );
}

export async function getProductReviews(
  productId: string,
): Promise<ProductReviews> {
  return request<ProductReviews>(
    `/api/products/${encodeURIComponent(productId)}/reviews`,
  );
}

export async function submitReview(
  productId: string,
  input: ReviewInput,
): Promise<Review> {
  const data = await request<{ review: Review }>(
    `/api/products/${encodeURIComponent(productId)}/reviews`,
    json("POST", input),
  );
  return data.review;
}

export async function updateReview(
  productId: string,
  input: ReviewInput,
): Promise<Review> {
  const data = await request<{ review: Review }>(
    `/api/products/${encodeURIComponent(productId)}/reviews`,
    json("PATCH", input),
  );
  return data.review;
}

export async function uploadReviewPhoto(
  productId: string,
  photo: Blob,
): Promise<Review> {
  const data = await request<{ review: Review }>(
    `/api/products/${encodeURIComponent(productId)}/reviews/photo`,
    {
      method: "POST",
      body: photo,
      headers: { "content-type": photo.type || "image/jpeg" },
    },
  );
  return data.review;
}

export async function removeReviewPhoto(productId: string): Promise<void> {
  await request<{ deleted: boolean }>(
    `/api/products/${encodeURIComponent(productId)}/reviews/photo`,
    json("DELETE"),
  );
}

export async function deleteReview(productId: string): Promise<void> {
  await request<{ deleted: boolean }>(
    `/api/products/${encodeURIComponent(productId)}/reviews`,
    json("DELETE"),
  );
}
