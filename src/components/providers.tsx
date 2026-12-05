"use client";
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartItem, User } from "@/lib/types";
type Store = {
  cart: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  user: User | null;
  hydrated: boolean;
  addToCart: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  toggleWishlist: (id: string) => void;
  viewProduct: (id: string) => void;
  signIn: (name: string, email: string, role?: User["role"]) => void;
  signOut: () => void;
};
const StoreContext = createContext<Store | null>(null);
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function Providers({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setCart(read("electro-cart", []));
    setWishlist(read("electro-wishlist", []));
    setRecentlyViewed(read("electro-recent", []));
    setUser(read("electro-user", null));
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("electro-cart", JSON.stringify(cart));
  }, [cart, hydrated]);
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("electro-wishlist", JSON.stringify(wishlist));
  }, [wishlist, hydrated]);
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("electro-recent", JSON.stringify(recentlyViewed));
  }, [recentlyViewed, hydrated]);
  useEffect(() => {
    if (!hydrated) return;
    if (user) localStorage.setItem("electro-user", JSON.stringify(user));
    else localStorage.removeItem("electro-user");
  }, [user, hydrated]);
  const viewProduct = useCallback(
    (id: string) =>
      setRecentlyViewed((items) =>
        items[0] === id
          ? items
          : [id, ...items.filter((item) => item !== id)].slice(0, 12),
      ),
    [],
  );
  const value = useMemo<Store>(
    () => ({
      cart,
      wishlist,
      recentlyViewed,
      user,
      hydrated,
      addToCart: (id) =>
        setCart((items) =>
          items.some((item) => item.id === id)
            ? items.map((item) =>
                item.id === id
                  ? { ...item, quantity: item.quantity + 1 }
                  : item,
              )
            : [...items, { id, quantity: 1 }],
        ),
      setQuantity: (id, quantity) =>
        setCart((items) =>
          quantity <= 0
            ? items.filter((item) => item.id !== id)
            : items.map((item) =>
                item.id === id ? { ...item, quantity } : item,
              ),
        ),
      toggleWishlist: (id) =>
        setWishlist((items) =>
          items.includes(id)
            ? items.filter((item) => item !== id)
            : [...items, id],
        ),
      viewProduct,
      signIn: (name, email, role = "customer") =>
        setUser({ name, email, role }),
      signOut: () => setUser(null),
    }),
    [cart, wishlist, recentlyViewed, user, hydrated, viewProduct],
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
