"use client";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { money } from "@/lib/format";
import { useStore } from "@/components/providers";
import { StarIcon } from "@/components/icons";

export function ProductCard({ product }: { product: Product }) {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const saved = wishlist.includes(product.id);
  const isNew = product.tag.toLowerCase().includes("new");

  return (
    <article className="product-card">
      <button
        className={`heart ${saved ? "saved" : ""}`}
        onClick={() => void toggleWishlist(product)}
        aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
      >
        {saved ? "♥" : "♡"}
      </button>
      <Link className="product-picture" href={`/products/${product.id}`}>
        <img src={product.image} alt={product.name} loading="lazy" />
        {product.tag && (
          <span className={isNew ? "tag-new" : undefined}>{product.tag}</span>
        )}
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
              <b>
                <StarIcon />
              </b>
              {product.rating.toFixed(1)}
            </>
          ) : (
            <span>Curated pick</span>
          )}
        </div>
        <div className="price-line">
          <strong>{money(product.price)}</strong>
          {product.old !== null && product.old > product.price && (
            <del>{money(product.old)}</del>
          )}
        </div>
        <button className="add-button" onClick={() => void addToCart(product)}>
          Add to cart
        </button>
      </div>
    </article>
  );
}
