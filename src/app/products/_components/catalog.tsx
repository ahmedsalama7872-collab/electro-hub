"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { useStore } from "@/components/providers";
import { getCategories, getProducts } from "@/lib/api";
import type { Product } from "@/lib/types";
export default function Catalog() {
  const { error: storeError } = useStore();
  const query = useSearchParams();
  const [search, setSearch] = useState(query.get("q") ?? "");
  const [category, setCategory] = useState(query.get("category") ?? "");
  const [shown, setShown] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      getProducts({ keyword: search, category, limit: 100 }),
      getCategories(),
    ])
      .then(([page, categoryItems]) => {
        if (!active) return;
        setShown(page.items);
        setCategories(categoryItems.map((item) => item.name));
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load products.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, category]);
  return (
    <main className="page wrap">
      <span className="eyebrow">THE COLLECTION</span>
      <div className="page-title">
        <div>
          <h1>Find your next favorite.</h1>
          <p>
            Thoughtful technology for every day. Explore our handpicked
            selection and find the right fit.
          </p>
        </div>
        <span>{shown.length} products</span>
      </div>
      <div className="filters">
        <label className="search catalog-search">
          ⌕{" "}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products and brands…"
          />
        </label>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      {loading && <p role="status">Loading products…</p>}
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
      {!loading && !error && shown.length ? (
        <div className="product-grid">
          {shown.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : !loading && !error ? (
        <div className="empty">
          <h2>No matches found</h2>
          <p>Try another search or category.</p>
        </div>
      ) : null}
    </main>
  );
}
