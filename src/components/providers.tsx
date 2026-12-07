"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  addToCart as apiAddToCart,
  addToWishlist as apiAddToWishlist,
  getCart,
  getMe,
  getWishlist,
  removeCartItem,
  removeFromWishlist as apiRemoveFromWishlist,
  signIn as apiSignIn,
  signOut as apiSignOut,
  track,
  updateCartItem,
} from "@/lib/api";
import type { CartItem, CartLine, Product, User } from "@/lib/types";

type Credentials = { email: string; password: string };
type Store = {
  cart: CartItem[];
  wishlist: string[];
  wishlistProducts: Product[];
  recentlyViewed: string[];
  user: User | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  addToCart: (product: Product) => Promise<void>;
  setQuantity: (id: string, quantity: number) => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  viewProduct: (id: string) => void;
  signIn: (credentials: Credentials) => Promise<User>;
  signOut: () => Promise<void>;
  syncCart: () => void;
};

const StoreContext = createContext<Store | null>(null);

function mapCart(items: CartLine[]): CartItem[] {
  return items.map((item) => ({
    id: item.productId,
    quantity: item.count,
    product: item.product,
  }));
}

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem("electro-recent");
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) && parsed.every((id) => typeof id === "string")
      ? parsed
      : [];
  } catch {
    return [];
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function Providers({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAccount() {
      setRecentlyViewed(readRecent());
      try {
        const account = await getMe();
        if (!active) return;
        setUser(account);
        const [cartItems, savedProducts] = await Promise.all([
          getCart(),
          getWishlist(),
        ]);
        if (!active) return;
        setCart(mapCart(cartItems));
        setWishlistProducts(savedProducts);
      } catch (caught) {
        if (!active) return;
        if (!(caught instanceof ApiError && caught.status === 401)) {
          setError(messageOf(caught));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadAccount();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("electro-recent", JSON.stringify(recentlyViewed));
  }, [recentlyViewed]);

  const viewProduct = useCallback((id: string) => {
    setRecentlyViewed((items) =>
      items[0] === id
        ? items
        : [id, ...items.filter((item) => item !== id)].slice(0, 12),
    );
  }, []);

  const addToCart = useCallback(
    async (product: Product) => {
      setError(null);
      const previous = cart;
      setCart((items) => {
        const existing = items.find((item) => item.id === product.id);
        return existing
          ? items.map((item) =>
              item.id === product.id
                ? { ...item, quantity: item.quantity + 1 }
                : item,
            )
          : [...items, { id: product.id, quantity: 1, product }];
      });
      try {
        setCart(mapCart(await apiAddToCart(product.id)));
        void track("cart", product.id).catch(() => undefined);
      } catch (caught) {
        setCart(previous);
        setError(messageOf(caught));
      }
    },
    [cart],
  );

  const setQuantity = useCallback(
    async (id: string, quantity: number) => {
      setError(null);
      const previous = cart;
      setCart((items) =>
        quantity <= 0
          ? items.filter((item) => item.id !== id)
          : items.map((item) =>
              item.id === id ? { ...item, quantity } : item,
            ),
      );
      try {
        const items =
          quantity <= 0
            ? await removeCartItem(id)
            : await updateCartItem(id, quantity);
        setCart(mapCart(items));
      } catch (caught) {
        setCart(previous);
        setError(messageOf(caught));
      }
    },
    [cart],
  );

  const toggleWishlist = useCallback(
    async (product: Product) => {
      setError(null);
      const previous = wishlistProducts;
      const isSaved = previous.some((item) => item.id === product.id);
      setWishlistProducts(
        isSaved
          ? previous.filter((item) => item.id !== product.id)
          : [...previous, product],
      );
      try {
        setWishlistProducts(
          isSaved
            ? await apiRemoveFromWishlist(product.id)
            : await apiAddToWishlist(product.id),
        );
        void track("wishlist", product.id, isSaved ? "remove" : "add").catch(
          () => undefined,
        );
      } catch (caught) {
        setWishlistProducts(previous);
        setError(messageOf(caught));
      }
    },
    [wishlistProducts],
  );

  const signIn = useCallback(async (credentials: Credentials) => {
    setError(null);
    const account = await apiSignIn(credentials);
    const [cartItems, savedProducts] = await Promise.all([
      getCart(),
      getWishlist(),
    ]);
    setUser(account);
    setCart(mapCart(cartItems));
    setWishlistProducts(savedProducts);
    return account;
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await apiSignOut();
      setUser(null);
      setCart([]);
      setWishlistProducts([]);
    } catch (caught) {
      setError(messageOf(caught));
      throw caught;
    }
  }, []);

  const syncCart = useCallback(() => setCart([]), []);
  const wishlist = useMemo(
    () => wishlistProducts.map((product) => product.id),
    [wishlistProducts],
  );
  const value = useMemo<Store>(
    () => ({
      cart,
      wishlist,
      wishlistProducts,
      recentlyViewed,
      user,
      loading,
      error,
      clearError: () => setError(null),
      addToCart,
      setQuantity,
      toggleWishlist,
      viewProduct,
      signIn,
      signOut,
      syncCart,
    }),
    [
      cart,
      wishlist,
      wishlistProducts,
      recentlyViewed,
      user,
      loading,
      error,
      addToCart,
      setQuantity,
      toggleWishlist,
      viewProduct,
      signIn,
      signOut,
      syncCart,
    ],
  );
  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): Store {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside Providers");
  return value;
}
