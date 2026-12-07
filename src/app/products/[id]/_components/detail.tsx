"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/providers";
import { getProduct, getProducts, track } from "@/lib/api";
import { money } from "@/lib/format";
import type { Product } from "@/lib/types";
import { ProductCard } from "@/components/product-card";
import { Reviews } from "@/app/products/[id]/_components/reviews";
import {
  CheckIcon,
  ShieldIcon,
  SupportIcon,
  TruckIcon,
} from "@/components/icons";

export default function Detail({ id }: { id: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const trackedProduct = useRef("");
  const { addToCart, viewProduct, error: storeError } = useStore();

  useEffect(() => {
    let active = true;
    getProduct(id)
      .then(async (item) => {
        if (!active) return;
        setProduct(item);
        setImage(item.image);
        viewProduct(item.id);
        const page = await getProducts({ category: item.category, limit: 8 });
        if (active)
          setSimilar(page.items.filter((entry) => entry.id !== item.id));
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "We couldn't load this product.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, viewProduct]);

  useEffect(() => {
    if (trackedProduct.current === id) return;
    trackedProduct.current = id;
    void track("view", id).catch(() => undefined);
  }, [id]);

  if (loading)
    return (
      <main className="page wrap" role="status">
        Loading product…
      </main>
    );
  if (error || !product)
    return (
      <main className="page wrap">
        <p className="field-error" role="alert">
          {error || "We couldn't find that product."}
        </p>
        <Link className="primary-link" href="/products">
          Browse products
        </Link>
      </main>
    );

  return (
    <main className="page wrap">
      <div className="crumb">
        <Link href="/">Home</Link> / <Link href="/products">Shop</Link> /{" "}
        {product.category}
      </div>
      <div className="detail">
        <div>
          <div className="detail-image">
            <img src={image} alt={product.name} />
          </div>
          <div className="thumbs">
            {product.images.map((src) => (
              <button key={src} onClick={() => setImage(src)} aria-label="View product image">
                <img src={src} alt="" />
              </button>
            ))}
          </div>
        </div>
        <div className="detail-copy">
          <span className="eyebrow">
            {product.brand} · {product.category}
          </span>
          <h1>{product.name}</h1>
          <div className="rating">
            <b>★★★★★</b> {product.rating.toFixed(1)} 
          </div>
          <div> In stock</div>
          <div className="detail-price">
            {money(product.price)}
            {product.old !== null && <del>{money(product.old)}</del>}
          </div>
          <p>{product.description}</p>
          <p className="stock">
            <CheckIcon width={15} height={15} /> In stock · {product.stock} ready
            to ship
          </p>
          <button className="btn" onClick={() => void addToCart(product)}>
            Add to cart · {money(product.price)}
          </button>
          {storeError && (
            <p className="field-error" role="alert">
              {storeError}
            </p>
          )}
          <div className="detail-notes">
            <span>
              <TruckIcon /> Free delivery on orders over EGP 500
            </span>
            <span>
              <ShieldIcon /> Easy, no-fuss returns
            </span>
            <span>
              <SupportIcon /> Friendly support, around the clock
            </span>
          </div>
        </div>
      </div>
      <Reviews productId={product.id} productRating={product.rating} />
      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">You might also like</span>
            <h2>Similar products.</h2>
          </div>
          <Link href="/products">Shop all</Link>
        </div>
        {similar.length ? (
          <div className="product-grid">
            {similar.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        ) : (
          <p role="status">No similar products found.</p>
        )}
      </section>
    </main>
  );
}
