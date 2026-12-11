"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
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
/** What a signed-out visitor asked for, kept until they sign in. */
type PendingIntent = { kind: "cart" | "wishlist"; product: Product };
/** The confirmation shown once something lands in the cart or the wishlist. */
type Notice = { id: number; kind: "cart" | "wishlist"; product: Product };
type Store = {
  cart: CartItem[];
  wishlist: string[];
  wishlistProducts: Product[];
  recentlyViewed: string[];
  user: User | null;
  loading: boolean;
  error: string | null;
  /** Words for the sign-in prompt, set when a guest tries to save something. */
  authPrompt: string | null;
  /** The last item added, for the confirmation popup. */
  notice: Notice | null;
  clearError: () => void;
  dismissAuthPrompt: () => void;
  dismissNotice: () => void;
  /** One-shot: the page to return to after signing in, then cleared. */
  consumePendingPath: () => string | null;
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
  const pathname = usePathname();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);
  const [pendingIntent, setPendingIntent] = useState<PendingIntent | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeCount = useRef(0);
  const pendingPath = useRef<string | null>(null);
  // A click can land before the account has finished loading; hold it rather
  // than guess that a signed-in visitor is a guest.
  const queuedClick = useRef<PendingIntent | null>(null);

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

  /**
   * The cart, the wishlist and every recommendation signal are stored against
   * an account, so a signed-out visitor cannot save anything yet. Ask them to
   * sign in and hold what they asked for, instead of dropping it silently.
   */
  const askToSignIn = useCallback(
    (intent: PendingIntent, prompt: string) => {
      setError(null);
      setPendingIntent(intent);
      pendingPath.current = pathname;
      setAuthPrompt(prompt);
    },
    [pathname],
  );

  /**
   * A signed-in add is not silent: the popup names the item and offers the
   * way to the cart or the wishlist. Each add gets a new id so a second click
   * restarts the countdown instead of showing a stale one.
   */
  const showNotice = useCallback(
    (kind: PendingIntent["kind"], product: Product) => {
      noticeCount.current += 1;
      setNotice({ id: noticeCount.current, kind, product });
    },
    [],
  );

  const addToCart = useCallback(
    async (product: Product) => {
      if (loading) {
        queuedClick.current = { kind: "cart", product };
        return;
      }
      if (!user) {
        askToSignIn(
          { kind: "cart", product },
          `Sign in to add ${product.name} to your cart. It stays here once you do.`,
        );
        return;
      }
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
        showNotice("cart", product);
        void track("cart", product.id).catch(() => undefined);
      } catch (caught) {
        setCart(previous);
        setError(messageOf(caught));
      }
    },
    [cart, user, loading, askToSignIn, showNotice],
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
      if (loading) {
        queuedClick.current = { kind: "wishlist", product };
        return;
      }
      if (!user) {
        askToSignIn(
          { kind: "wishlist", product },
          `Sign in to save ${product.name} to your wishlist.`,
        );
        return;
      }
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
        if (!isSaved) showNotice("wishlist", product);
        void track("wishlist", product.id, isSaved ? "remove" : "add").catch(
          () => undefined,
        );
      } catch (caught) {
        setWishlistProducts(previous);
        setError(messageOf(caught));
      }
    },
    [wishlistProducts, user, loading, askToSignIn, showNotice],
  );

  // Run a click that arrived while the account was still loading.
  useEffect(() => {
    if (loading || !queuedClick.current) return;
    const queued = queuedClick.current;
    queuedClick.current = null;
    if (queued.kind === "cart") void addToCart(queued.product);
    else void toggleWishlist(queued.product);
  }, [loading, addToCart, toggleWishlist]);

  const signIn = useCallback(
    async (credentials: Credentials) => {
      setError(null);
      const account = await apiSignIn(credentials);
      const [cartItems, savedProducts] = await Promise.all([
        getCart(),
        getWishlist(),
      ]);
      setUser(account);
      setCart(mapCart(cartItems));
      setWishlistProducts(savedProducts);
      // Finish whatever they were trying to save before they signed in.
      const intent = pendingIntent;
      setPendingIntent(null);
      setAuthPrompt(null);
      if (intent) {
        try {
          if (intent.kind === "cart") {
            setCart(mapCart(await apiAddToCart(intent.product.id)));
            showNotice("cart", intent.product);
            void track("cart", intent.product.id).catch(() => undefined);
          } else {
            setWishlistProducts(await apiAddToWishlist(intent.product.id));
            showNotice("wishlist", intent.product);
            void track("wishlist", intent.product.id, "add").catch(
              () => undefined,
            );
          }
        } catch (caught) {
          setError(messageOf(caught));
        }
      }
      return account;
    },
    [pendingIntent, showNotice],
  );

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await apiSignOut();
      setUser(null);
      setCart([]);
      setWishlistProducts([]);
      setPendingIntent(null);
      setAuthPrompt(null);
      setNotice(null);
      pendingPath.current = null;
    } catch (caught) {
      setError(messageOf(caught));
      throw caught;
    }
  }, []);

  const dismissAuthPrompt = useCallback(() => {
    setAuthPrompt(null);
    setPendingIntent(null);
    pendingPath.current = null;
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const consumePendingPath = useCallback(() => {
    const path = pendingPath.current;
    pendingPath.current = null;
    return path;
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
      authPrompt,
      notice,
      clearError: () => setError(null),
      dismissAuthPrompt,
      dismissNotice,
      consumePendingPath,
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
      authPrompt,
      notice,
      dismissAuthPrompt,
      dismissNotice,
      consumePendingPath,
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
