"use client";
import { type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/components/providers";
import { useTheme } from "@/components/theme-provider";
import {
  AdminIcon,
  CartIcon,
  HeartIcon,
  HomeIcon,
  MoonIcon,
  SearchIcon,
  ShopIcon,
  SparkIcon,
  SunIcon,
  UserIcon,
} from "@/components/icons";

export function Navbar() {
  const { cart, wishlist, user } = useStore();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const count = cart.reduce((total, item) => total + item.quantity, 0);
  const wishlistCount = wishlist.length;
  const isProductsRoute =
    pathname === "/products" || pathname.startsWith("/products/");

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
          <span>Free shipping on orders over EGP 500</span>
          <span>New arrivals, thoughtfully chosen</span>
          <span>+1 (800) 123-4567 · support@electrohub.com</span>
        </div>
      </div>
      <header className="header">
        <div className="wrap header-inner">
          <div className="header-search">
            <form
              className="nav-search"
              action="/products"
              role="search"
              onSubmit={submitSearch}
            >
              <SearchIcon />
              <input
                name="q"
                placeholder="Search products or brands"
                aria-label="Search the store"
              />
            </form>
          </div>
          <Link className="brand" href="/" aria-label="Electro Hub — home">
            <img src="/electro-logo.png" alt="" />
            <b>
              Electro Hub
              <span>
                <SparkIcon />
              </span>
            </b>
          </Link>
          <nav className="nav" aria-label="Main navigation">
            <Link
              className={`nav-icon${pathname === "/" ? " active" : ""}`}
              href="/"
              aria-label="Home"
              title="Home"
              aria-current={pathname === "/" ? "page" : undefined}
            >
              <HomeIcon />
            </Link>
            <Link
              className={`nav-icon${isProductsRoute ? " active" : ""}`}
              href="/products"
              aria-label="Shop"
              title="Shop"
              aria-current={isProductsRoute ? "page" : undefined}
            >
              <ShopIcon />
            </Link>
            <Link
              className={`nav-icon nav-icon-badged${pathname === "/wishlist" ? " active" : ""}`}
              href="/wishlist"
              aria-label={`Wishlist${wishlistCount ? `, ${wishlistCount} items` : ""}`}
              title="Wishlist"
              aria-current={pathname === "/wishlist" ? "page" : undefined}
            >
              <HeartIcon />
              {wishlistCount > 0 && <i aria-hidden="true">{wishlistCount}</i>}
            </Link>
            <Link
              className={`nav-icon nav-icon-badged${pathname === "/cart" || pathname === "/checkout" ? " active" : ""}`}
              href="/cart"
              aria-label={`Cart${count ? `, ${count} items` : ""}`}
              title="Cart"
              aria-current={
                pathname === "/cart" || pathname === "/checkout"
                  ? "page"
                  : undefined
              }
            >
              <CartIcon />
              {count > 0 && <i aria-hidden="true">{count}</i>}
            </Link>
            <Link
              className={`nav-icon${pathname === "/dashboard" || pathname === "/login" ? " active" : ""}`}
              href={user ? "/dashboard" : "/login"}
              aria-label="Account"
              title="Account"
              aria-current={
                pathname === "/dashboard" || pathname === "/login"
                  ? "page"
                  : undefined
              }
            >
              <UserIcon />
            </Link>
            {user?.role === "admin" && (
              <Link
                className={`nav-icon${pathname === "/admin" || pathname.startsWith("/admin/") ? " active" : ""}`}
                href="/admin"
                aria-label="Admin dashboard"
                title="Admin dashboard"
                aria-current={
                  pathname === "/admin" || pathname.startsWith("/admin/")
                    ? "page"
                    : undefined
                }
              >
                <AdminIcon />
              </Link>
            )}
            <button
              type="button"
              className="nav-icon theme-toggle"
              onClick={toggleTheme}
              aria-label="Switch between light and dark mode"
              aria-pressed={theme === "dark"}
              title={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
            >
              <MoonIcon className="theme-toggle-moon" />
              <SunIcon className="theme-toggle-sun" />
            </button>
          </nav>
        </div>
      </header>
    </>
  );
}
