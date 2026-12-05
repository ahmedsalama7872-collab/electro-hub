"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import products from "@/data/products.json";
import { ProductCard } from "@/components/product-card";
export default function Catalog() {
  const query = useSearchParams();
  const [search, setSearch] = useState(query.get("q") ?? "");
  const [category, setCategory] = useState(query.get("category") ?? "");
  const categories = [...new Set(products.map((p) => p.category))];
  const shown = useMemo(
    () =>
      products.filter(
        (p) =>
          (!category || p.category === category) &&
          `${p.name} ${p.brand}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [category, search],
  );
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
      {shown.length ? (
        <div className="product-grid">
          {shown.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <h2>No matches found</h2>
          <p>Try another search or category.</p>
        </div>
      )}
    </main>
  );
}
