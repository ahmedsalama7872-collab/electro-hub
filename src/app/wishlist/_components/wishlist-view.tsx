"use client";
import Link from "next/link";
import products from "@/data/products.json";
import { useStore } from "@/components/providers";
import { ProductCard } from "@/components/product-card";
export default function WishlistView() {
  const { wishlist } = useStore();
  const saved = products.filter((p) => wishlist.includes(p.id));
  return (
    <main className="page wrap">
      <span className="eyebrow">SAVED FOR LATER</span>
      <h1>Your wishlist.</h1>
      <p>A little collection of things you love.</p>
      {saved.length ? (
        <div className="product-grid">
          {saved.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <span>♡</span>
          <h2>Your wishlist is waiting.</h2>
          <p>Save a few favorites to keep them close.</p>
          <Link className="primary-link" href="/products">
            Browse products →
          </Link>
        </div>
      )}
    </main>
  );
}
