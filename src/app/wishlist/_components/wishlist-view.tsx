"use client";
import Link from "next/link";
import { useStore } from "@/components/providers";
import { ProductCard } from "@/components/product-card";
export default function WishlistView() {
  const { wishlistProducts, loading, user, error } = useStore();
  if (loading)
    return (
      <main className="page wrap" role="status">
        Loading your wishlist…
      </main>
    );
  if (!user)
    return (
      <main className="page wrap">
        <h1>قائمة أمنياتك.</h1>
        <div className="empty">
          <p>سجل الدخول لعرض منتجاتك المحفوظة.</p>
          <Link className="primary-link" href="/login">
            تسجيل الدخول ←
          </Link>
        </div>
      </main>
    );
  return (
    <main className="page wrap">
      <span className="eyebrow">محفوظة لوقت لاحق</span>
      <h1>قائمة أمنياتك.</h1>
      <p>مجموعة صغيرة من الأشياء التي تحبها.</p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {wishlistProducts.length ? (
        <div className="product-grid">
          {wishlistProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <span>♡</span>
          <h2>قائمة أمنياتك بانتظارك.</h2>
          <p>احفظ بعض المنتجات المفضلة لتجدها بسهولة.</p>
          <Link className="primary-link" href="/products">
            Browse products →
          </Link>
        </div>
      )}
    </main>
  );
}
