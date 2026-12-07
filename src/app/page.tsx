"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { useStore } from "@/components/providers";
import { getCategories, getProducts, getRecommendations } from "@/lib/api";
import type { Category, Product, Recommendation } from "@/lib/types";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AudioIcon,
  CameraIcon,
  GamepadIcon,
  KeyboardIcon,
  PhoneIcon,
  ServerIcon,
  ShieldIcon,
  SparkIcon,
  SupportIcon,
  TruckIcon,
  WatchIcon,
} from "@/components/icons";

const tones = ["sand", "blue", "green", "rose"];

function categoryIcon(name: string) {
  const key = name.toLowerCase();
  if (key.includes("audio")) return <AudioIcon />;
  if (key.includes("camera")) return <CameraIcon />;
  if (key.includes("computer") || key.includes("laptop")) return <KeyboardIcon />;
  if (key.includes("gaming")) return <GamepadIcon />;
  if (key.includes("phone")) return <PhoneIcon />;
  if (key.includes("wearable") || key.includes("watch")) return <WatchIcon />;
  if (key.includes("network") || key.includes("storage")) return <ServerIcon />;
  return <SparkIcon />;
}

export default function Home() {
  const { error: storeError } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(true);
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
              : "We couldn't load the store right now.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getRecommendations()
      .then((items) => {
        if (active) setRecommendations(items);
      })
      .catch(() => {
        if (active) setRecommendations([]);
      })
      .finally(() => {
        if (active) setRecommendationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <section className="hero wrap">
        <div className="hero-media">
          <img src="/hero.png" alt="" />
        </div>
        <div className="hero-copy">
          <span className="eyebrow">Technology that inspires</span>
          <h1>
            Elevate your
            <br />
            everyday.
          </h1>
          <p>
            Discover devices that keep you connected, productive and ready for
            whatever comes next.
          </p>
          <div className="hero-actions">
            <Link className="primary-link" href="/products">
              Shop computers
              <ArrowRightIcon />
            </Link>
            <Link className="primary-link ghost" href="/products">
              Browse everything
            </Link>
          </div>
        </div>
        <span className="hero-label">Electro Hub · Computers</span>
      </section>

      {(recommendationsLoading || recommendations.length > 0) && (
        <section className="section wrap">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Made for you</span>
              <h2>Picked for you.</h2>
            </div>
            <Link href="/products">See all products</Link>
          </div>
          {recommendationsLoading ? (
            <div className="product-grid" aria-label="Loading recommendations">
              {Array.from({ length: 4 }, (_, index) => (
                <div className="recommendation-skeleton" key={index} />
              ))}
            </div>
          ) : (
            <div className="product-grid">
              {recommendations.map((item) => (
                <div key={item.productId}>
                  <ProductCard product={recommendationProduct(item)} />
                  <p className="recommendation-reason">{item.reason}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="trust wrap">
        <div className="trust-item">
          <span className="trust-icon">
            <ShieldIcon />
          </span>
          <div>
            <b>Chosen with care</b>
            <small>Technology for your everyday</small>
          </div>
        </div>
        <div className="trust-item">
          <span className="trust-icon">
            <TruckIcon />
          </span>
          <div>
            <b>Simple, safe checkout</b>
            <small>Free delivery over EGP 500</small>
          </div>
        </div>
        <div className="trust-item">
          <span className="trust-icon">
            <SupportIcon />
          </span>
          <div>
            <b>Help when you need it</b>
            <small>Real support at every step</small>
          </div>
        </div>
      </section>

      <section className="section wrap">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Built around your day</span>
            <h2>Start here.</h2>
          </div>
          <Link href="/products">All categories</Link>
        </div>
        <div className="category-grid">
          {categories.slice(0, 4).map((item, index) => (
            <Link
              className={`category-tile ${tones[index % tones.length]}`}
              key={item.name}
              href={`/products?category=${encodeURIComponent(item.name)}`}
            >
              <span className="tile-icon">{categoryIcon(item.name)}</span>
              <b>{item.name}</b>
              <small>{item.count} products, handpicked</small>
              <i>
                <ArrowUpRightIcon />
              </i>
            </Link>
          ))}
        </div>
      </section>

      <section className="section wrap">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Our favorites</span>
            <h2>Explore the Electro Hub collection.</h2>
          </div>
          <Link href="/products">View all products</Link>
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
          <span className="eyebrow">Small details, big difference</span>
          <h2>
            Great service,
            <br />
            with everything you need.
          </h2>
          <p>
            Free delivery over EGP 500, easy returns, and a team that is always
            ready to help.
          </p>
          <Link className="primary-link" href="/products">
            Find your next favorite
            <ArrowUpRightIcon />
          </Link>
        </div>
        <div className="promo-art">
          <span>
            <SparkIcon />
          </span>
          <b>
            Chosen
            <br />
            with care.
          </b>
          <i>Electro Hub · since day one</i>
        </div>
      </section>
    </main>
  );
}

function recommendationProduct(item: Recommendation): Product {
  return {
    id: item.productId,
    name: item.name,
    image: item.image,
    price: item.price,
    category: item.category,
    brand: item.brand,
    description: item.name,
    images: [item.image],
    old: null,
    rating: 0,
    stock: 0,
    stockStatus: "in_stock",
    priceStatus: "available",
    tag: "",
    features: [],
  };
}
