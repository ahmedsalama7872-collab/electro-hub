"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/providers";
import { getProduct, getProducts, track } from "@/lib/api";
import { money } from "@/lib/format";
import type { Product } from "@/lib/types";
import { ProductCard } from "@/components/product-card";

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
              : "تعذر تحميل هذا المنتج.",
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
        جارٍ تحميل المنتج…
      </main>
    );
  if (error || !product)
    return (
      <main className="page wrap">
        <p className="field-error" role="alert">
          {error || "لم يتم العثور على المنتج."}
        </p>
        <Link href="/products">تصفح المنتجات ←</Link>
      </main>
    );

  return (
    <main className="page wrap">
      <div className="crumb">
        <Link href="/">الرئيسية</Link> / <Link href="/products">المتجر</Link> /{" "}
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
                <img src={src} alt="صورة المنتج" />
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
            <b>★★★★★</b> {product.rating.toFixed(1)} · متوفر
          </div>
          <div className="detail-price">
            {money(product.price)}{" "}
            {product.old !== null && <del>{money(product.old)}</del>}
          </div>
          <p>{product.description}</p>
          <p className="stock">
            ✓ &nbsp; متوفر · {product.stock} جاهز للشحن
          </p>
          <button className="btn" onClick={() => void addToCart(product)}>
            أضف إلى السلة&nbsp; · &nbsp;{money(product.price)}
          </button>
          {storeError && (
            <p className="field-error" role="alert">
              {storeError}
            </p>
          )}
          <div className="detail-notes">
            <span>♧ توصيل مجاني للطلبات فوق 500 جنيه</span>
            <span>↺ إرجاع سهل ومريح</span>
            <span>◎ دعم ودود على مدار الساعة</span>
          </div>
        </div>
      </div>
      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">قد يعجبك أيضاً</span>
            <h2>منتجات مشابهة.</h2>
          </div>
          <Link href="/products">تسوق الجميع ←</Link>
        </div>
        {similar.length ? (
          <div className="product-grid">
            {similar.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        ) : (
          <p role="status">لم نعثر على منتجات مشابهة.</p>
        )}
      </section>
    </main>
  );
}
