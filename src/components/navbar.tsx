"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/components/providers";

type IconName = "home" | "shop" | "wishlist" | "cart" | "profile" | "search" | "admin";

function Icon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "home" && (
        <>
          <path d="m3 10 9-7 9 7" />
          <path d="M5 9v12h14V9M9 21v-7h6v7" />
        </>
      )}
      {name === "shop" && (
        <>
          <path d="M5 8h14l1 13H4L5 8Z" />
          <path d="M9 9V6a3 3 0 0 1 6 0v3" />
        </>
      )}
      {name === "wishlist" && (
        <path d="M20.8 8.6c0 5.3-8.8 11-8.8 11s-8.8-5.7-8.8-11A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.4Z" />
      )}
      {name === "cart" && (
        <>
          <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.5L21 8H6" />
          <circle cx="10" cy="20" r="1" />
          <circle cx="18" cy="20" r="1" />
        </>
      )}
      {name === "profile" && (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </>
      )}
      {name === "search" && (
        <>
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 5 5" />
        </>
      )}
      {name === "admin" && (
        <>
          <rect x="3" y="3" width="8" height="8" rx="1" />
          <rect x="13" y="3" width="8" height="5" rx="1" />
          <rect x="13" y="10" width="8" height="11" rx="1" />
          <rect x="3" y="13" width="8" height="8" rx="1" />
        </>
      )}
    </svg>
  );
}

export function Navbar() {
  const { cart, wishlist, user } = useStore();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const count = cart.reduce((total, item) => total + item.quantity, 0);
  const wishlistCount = wishlist.length;
  const isProductsRoute = pathname === "/products" || pathname.startsWith("/products/");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setSearchOpen(false));
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    if (!String(formData.get("q") ?? "").trim()) {
      event.preventDefault();
    }
  }

  return (
    <>
      <div className="topbar">
        <div className="wrap topbar-inner">
          <span>♧ &nbsp;شحن مجاني للطلبات التي تتجاوز 500 جنيه</span>
          <span>وصل حديثاً، باختيارات مدروسة</span>
          <span>+1 (800) 123-4567 &nbsp;·&nbsp; support@electrohub.com</span>
        </div>
      </div>
      <header className="header">
        <div className="wrap header-inner" dir="rtl">
          <Link className="brand" href="/" aria-label="Electro Hub - الرئيسية">
            <img src="/electro-logo.png" alt="" />
            <b>
              Electro Hub<span>✳</span>
            </b>
          </Link>
          <nav className="nav navbar-tools" aria-label="التنقل الرئيسي" dir="rtl">
            <Link
              className={`nav-icon${pathname === "/" ? " active" : ""}`}
              href="/"
              aria-label="الرئيسية"
              title="الرئيسية"
              aria-current={pathname === "/" ? "page" : undefined}
            >
              <Icon name="home" />
            </Link>
            <Link
              className={`nav-icon${isProductsRoute ? " active" : ""}`}
              href="/products"
              aria-label="المتجر"
              title="المتجر"
              aria-current={isProductsRoute ? "page" : undefined}
            >
              <Icon name="shop" />
            </Link>
            <Link
              className={`nav-icon nav-icon-badged${pathname === "/wishlist" ? " active" : ""}`}
              href="/wishlist"
              aria-label={`المفضلة${wishlistCount ? `، ${wishlistCount} منتجات` : ""}`}
              title="المفضلة"
              aria-current={pathname === "/wishlist" ? "page" : undefined}
            >
              <Icon name="wishlist" />
              {wishlistCount > 0 && <i aria-hidden="true">{wishlistCount}</i>}
            </Link>
            <Link
              className={`nav-icon nav-icon-badged${pathname === "/cart" || pathname === "/checkout" ? " active" : ""}`}
              href="/cart"
              aria-label={`السلة${count ? `، ${count} منتجات` : ""}`}
              title="السلة"
              aria-current={pathname === "/cart" || pathname === "/checkout" ? "page" : undefined}
            >
              <Icon name="cart" />
              {count > 0 && <i aria-hidden="true">{count}</i>}
            </Link>
            <Link
              className={`nav-icon${pathname === "/dashboard" || pathname === "/login" ? " active" : ""}`}
              href={user ? "/dashboard" : "/login"}
              aria-label="حسابي"
              title="حسابي"
              aria-current={pathname === "/dashboard" || pathname === "/login" ? "page" : undefined}
            >
              <Icon name="profile" />
            </Link>
            {user?.role === "admin" && (
              <Link
                className={`nav-icon${pathname === "/admin" || pathname.startsWith("/admin/") ? " active" : ""}`}
                href="/admin"
                aria-label="لوحة التحكم"
                title="لوحة التحكم"
                aria-current={pathname === "/admin" || pathname.startsWith("/admin/") ? "page" : undefined}
              >
                <Icon name="admin" />
              </Link>
            )}
            <div className="nav-search-wrap">
              {searchOpen ? (
                <form
                  className="nav-search-expanded"
                  action="/products"
                  role="search"
                  onSubmit={submitSearch}
                >
                  <input
                    autoFocus
                    name="q"
                    placeholder="ابحث عن منتج أو علامة…"
                    aria-label="ابحث في المتجر"
                  />
                  <button type="submit" aria-label="تنفيذ البحث" title="بحث">
                    <Icon name="search" />
                  </button>
                  <button
                    type="button"
                    className="nav-search-close"
                    onClick={() => setSearchOpen(false)}
                    aria-label="إغلاق البحث"
                    title="إغلاق البحث"
                  >
                    ×
                  </button>
                </form>
              ) : (
                <button
                  className={`nav-icon${isProductsRoute ? " active" : ""}`}
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="بحث"
                  title="بحث"
                  aria-expanded={false}
                >
                  <Icon name="search" />
                </button>
              )}
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}
