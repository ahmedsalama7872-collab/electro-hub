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
        <h1>Your wishlist.</h1>
        <div className="empty">
          <p>Sign in to see the products you saved.</p>
          <Link className="primary-link" href="/login">
            Sign in
          </Link>
        </div>
      </main>
    );
  return (
    <main className="page wrap">
      <span className="eyebrow">Saved for later</span>
      <h1>Your wishlist.</h1>
      <p>A short list of the things you like.</p>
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
          <h2>Nothing saved yet.</h2>
          <p>Save the products you love and find them here.</p>
          <Link className="primary-link" href="/products">
            Browse products
          </Link>
        </div>
      )}
    </main>
  );
}
