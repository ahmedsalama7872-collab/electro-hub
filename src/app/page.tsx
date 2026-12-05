"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { useStore } from "@/components/providers";
import { getCategories, getProducts } from "@/lib/api";
import type { Category, Product } from "@/lib/types";
const categories = [
  {
    name: "Computers",
    icon: "⌨",
    detail: "Make room for big ideas",
    tone: "sand",
  },
  {
    name: "Phones & Accessories",
    icon: "▯",
    detail: "Your world, closer",
    tone: "blue",
  },
  { name: "Audio", icon: "♫", detail: "Find your frequency", tone: "green" },
  {
    name: "Wearables",
    icon: "◷",
    detail: "A little more in sync",
    tone: "rose",
  },
];
export default function Home() {
  const { error: storeError } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([getProducts({ limit: 8 }), getCategories()])
      .then(([productPage, categoryItems]) => {
        if (!active) return;
        setProducts(productPage.items);
        setCategories(categoryItems);
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load the store.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <main>
      <section className="hero wrap">
        <div className="hero-photo" />
        <div className="hero-copy">
          <span className="eyebrow">— &nbsp; TECH THAT MOVES YOU</span>
          <h1>
            Upgrade your
            <br />
            everyday.
          </h1>
          <p>
            Discover the devices that keep you connected, productive, and ready
            for what’s next.
          </p>
          <Link className="primary-link" href="/products">
            Explore computers <b>↗</b>
          </Link>
          <small>CURATED FOR YOU &nbsp; · &nbsp; 01 — 03</small>
        </div>
        <span className="hero-label">
          ELECTRO HUB &nbsp; • &nbsp; COMPUTERS
        </span>
      </section>
      <section className="trust wrap">
        <div>
          <i>01</i>
          <b>Curated with care</b>
          <small>Technology for real life</small>
        </div>
        <div>
          <i>02</i>
          <b>Simple, secure checkout</b>
          <small>A smoother way to shop</small>
        </div>
        <div>
          <i>03</i>
          <b>Support when you need it</b>
          <small>Real help, every step</small>
        </div>
      </section>
      <section className="section wrap">
        <div className="section-heading">
          <div>
            <span className="eyebrow">MADE FOR YOUR EVERYDAY</span>
            <h2>A good place to start.</h2>
          </div>
          <Link href="/products">All categories&nbsp; →</Link>
        </div>
        <div className="category-grid">
          {categories.slice(0, 4).map((item, index) => (
            <Link
              className={`category-tile ${["sand", "blue", "green", "rose"][index]}`}
              key={item.name}
              href={`/products?category=${encodeURIComponent(item.name)}`}
            >
              <span>{["⌨", "▯", "♫", "◷"][index]}</span>
              <b>{item.name}</b>
              <small>{item.count} carefully selected products</small>
              <i>↗</i>
            </Link>
          ))}
        </div>
      </section>
      <section className="section wrap">
        <div className="section-heading">
          <div>
            <span className="eyebrow">GOOD THINGS, PICKED FOR YOU</span>
            <h2>Explore the ABO collection.</h2>
          </div>
          <Link href="/products">Explore all products&nbsp; →</Link>
        </div>
        <div className="product-grid">
          {loading && <p role="status">Loading featured products…</p>}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {storeError && (
            <p className="field-error" role="alert">
              {storeError}
            </p>
          )}
          {!loading &&
            !error &&
            products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
        </div>
      </section>
      <section className="promo wrap">
        <div>
          <span className="eyebrow">THE LITTLE THINGS, INCLUDED</span>
          <h2>
            Good service comes
            <br />
            with the good stuff.
          </h2>
          <p>
            Free delivery over 500 EGP, easy returns, and real people ready to
            help.
          </p>
          <Link className="primary-link" href="/products">
            Find your next favorite <b>↗</b>
          </Link>
        </div>
        <div className="promo-art">
          <span>✳</span>
          <b>
            GOOD
            <br />
            CHOICES.
          </b>
          <i>Electro Hub · Since day one</i>
        </div>
      </section>
    </main>
  );
}
