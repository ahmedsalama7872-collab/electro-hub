"use client";
import Link from "next/link";
import { useStore } from "@/components/providers";
export function Navbar() {
  const { cart, wishlist, user } = useStore();
  const count = cart.reduce((n, item) => n + item.quantity, 0);
  return (
    <>
      <div className="topbar">
        <div className="wrap topbar-inner">
          <span>♧ &nbsp;Free shipping on orders over 500 EGP</span>
          <span>New arrivals, chosen with care</span>
          <span>+1 (800) 123-4567 &nbsp;·&nbsp; support@electrohub.com</span>
        </div>
      </div>
      <header className="header">
        <div className="wrap header-inner">
          <Link className="brand" href="/">
            <img src="/electro-logo.png" alt="" />
            <b>
              Electro Hub<span>✳</span>
            </b>
          </Link>
          <form className="search" action="/products">
            <input name="q" placeholder="Search products, brands and more…" />
            <button aria-label="Search">⌕</button>
          </form>
          <nav className="nav">
            <Link href="/">Home</Link>
            <Link href="/products">Shop</Link>
            <Link href="/products?category=Audio">Categories</Link>
          </nav>
          <div className="actions">
            <Link href={user ? "/dashboard" : "/login"} aria-label="Account">
              ♙
            </Link>
            <Link href="/wishlist" aria-label="Wishlist">
              ♡<i>{wishlist.length}</i>
            </Link>
            <Link href="/cart" aria-label="Cart">
              ♧<i>{count}</i>
            </Link>
            {user?.role === "admin" && (
              <Link className="admin-entry" href="/admin" dir="rtl">
                ▦ لوحة التحكم
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
