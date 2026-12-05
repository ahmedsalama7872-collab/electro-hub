"use client";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { money } from "@/lib/format";
import { useStore } from "@/components/providers";
export function ProductCard({ product }: { product: Product }) {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const saved = wishlist.includes(product.id);
  return (
    <article className="product-card">
      <button
        className={`heart ${saved ? "saved" : ""}`}
        onClick={() => void toggleWishlist(product)}
        aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      >
        {saved ? "♥" : "♡"}
      </button>
      <Link className="product-picture" href={`/products/${product.id}`}>
        <img src={product.image} alt={product.name} loading="lazy" />
        {product.tag && <span>{product.tag}</span>}
      </Link>
      <div className="product-info">
        <small>
          {product.brand} · {product.category}
        </small>
        <Link className="product-title" href={`/products/${product.id}`}>
          {product.name}
        </Link>
        <div className="rating">
          {product.rating > 0 ? (
            <>
              <b>★★★★★</b> {product.rating.toFixed(1)}
            </>
          ) : (
            <span>Picked for you</span>
          )}
        </div>
        <div className="price-line">
          <strong>{money(product.price)}</strong>
          {product.old !== null && product.old > product.price && (
            <del>{money(product.old)}</del>
          )}
        </div>
        <button className="add-button" onClick={() => void addToCart(product)}>
          ＋ Add to cart
        </button>
      </div>
    </article>
  );
}
