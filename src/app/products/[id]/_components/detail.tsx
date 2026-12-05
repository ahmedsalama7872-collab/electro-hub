"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/providers";
import { money } from "@/lib/format";
import { ProductCard } from "@/components/product-card";
import products from "@/data/products.json";
export default function Detail({ id }: { id: string }) {
  const product = products.find((p) => p.id === id);
  const [image, setImage] = useState(product?.image ?? "");
  const { addToCart, viewProduct } = useStore();
  useEffect(() => {
    if (product) viewProduct(product.id);
  }, [product, viewProduct]);
  if (!product)
    return (
      <main className="page wrap">
        <h1>Product not found</h1>
        <Link href="/products">Browse products →</Link>
      </main>
    );
  const similar = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);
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
              <button key={src} onClick={() => setImage(src)}>
                <img src={src} alt="Product view" />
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
            <b>★★★★★</b> {product.rating.toFixed(1)} · In stock
          </div>
          <div className="detail-price">
            {money(product.price)}{" "}
            {product.old !== null && <del>{money(product.old)}</del>}
          </div>
          <p>{product.description}</p>
          <p className="stock">
            ✓ &nbsp; In stock · {product.stock} ready to ship
          </p>
          <button className="btn" onClick={() => addToCart(product.id)}>
            Add to cart&nbsp; · &nbsp;{money(product.price)}
          </button>
          <div className="detail-notes">
            <span>♧ Free delivery over 500 EGP</span>
            <span>↺ Easy, stress-free returns</span>
            <span>◎ Friendly 24/7 support</span>
          </div>
        </div>
      </div>
      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOU MAY ALSO LIKE</span>
            <h2>Similar finds.</h2>
          </div>
          <Link href="/products">Shop all →</Link>
        </div>
        <div className="product-grid">
          {similar.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </main>
  );
}
