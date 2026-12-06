"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { useStore } from "@/components/providers";
import { getBrands, getCategories, getProducts, trackSearch } from "@/lib/api";
import type { Product } from "@/lib/types";
export default function Catalog() {
  const { error: storeError } = useStore();
  const query = useSearchParams();
  const [search, setSearch] = useState(query.get("q") ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(query.get("q") ?? "");
  const [category, setCategory] = useState(query.get("category") ?? "");
  const [brand, setBrand] = useState("");
  const [shown, setShown] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [page, setPage] = useState(1);
  const [numberOfPages, setNumberOfPages] = useState(1);
  const lastSentTerm = useRef("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    Promise.all([
      getProducts({ keyword: debouncedSearch, category, brand, page, limit: 24 }, controller.signal),
      getCategories(),
      getBrands(),
    ])
      .then(([page, categoryItems, brandItems]) => {
        if (!active) return;
        setShown(page.items);
        setResultCount(page.metadata.total);
        setNumberOfPages(page.metadata.numberOfPages);
        setCategories(categoryItems.map((item) => item.name));
        setBrands(brandItems.map((item) => item.name));
      })
      .catch((caught: unknown) => {
        if (active && !(caught instanceof DOMException && caught.name === "AbortError"))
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
      controller.abort();
    };
  }, [debouncedSearch, category, brand, page]);
  useEffect(() => {
    const textTerm = search.trim();
    const filterTerm = category.trim()
      ? `category:${category.trim().toLowerCase()}`
      : brand.trim()
        ? `brand:${brand.trim().toLowerCase()}`
        : "";
    const term = textTerm || filterTerm;
    if (!term) return;
    const timer = window.setTimeout(() => {
      if (lastSentTerm.current === term) return;
      lastSentTerm.current = term;
      void trackSearch(term, resultCount).catch(() => undefined);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [search, category, brand, resultCount]);
  return (
    <main className="page wrap">
      <span className="eyebrow">تشكيلتنا</span>
      <div className="page-title">
        <div>
          <h1>اكتشف منتجك المفضل القادم.</h1>
          <p>
            تقنيات مختارة بعناية لكل يوم. تصفح مجموعتنا واعثر على ما يناسبك.
          </p>
        </div>
        <span>{resultCount} منتج</span>
      </div>
      <p className="catalog-result-count" aria-live="polite">
        {resultCount} نتيجة{debouncedSearch.trim() ? ` عن «${debouncedSearch.trim()}»` : ""}
      </p>
      <div className="filters">
        <label className="search catalog-search">
          ⌕{" "}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن المنتجات والعلامات التجارية…"
          />
        </label>
        <select
          aria-label="تصفية حسب الفئة"
          value={category}
          onChange={(e) => { setCategory(e.target.value); setPage(1); }}
        >
          <option value="">جميع الفئات</option>
          {categories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select
          aria-label="تصفية حسب العلامة التجارية"
          value={brand}
          onChange={(e) => { setBrand(e.target.value); setPage(1); }}
        >
          <option value="">جميع العلامات التجارية</option>
          {brands.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      {loading && <p role="status">جارٍ تحميل المنتجات…</p>}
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
          <h2>لم نعثر على نتائج{debouncedSearch.trim() ? ` عن «${debouncedSearch.trim()}»` : ""}</h2>
          <p>جرّب بحثاً أو فئة أخرى.</p>
        </div>
      ) : null}
      {!loading && numberOfPages > 1 && <nav className="catalog-pagination" aria-label="صفحات المنتجات">
        <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>السابق</button>
        <span>صفحة {page} من {numberOfPages}</span>
        <button type="button" disabled={page >= numberOfPages} onClick={() => setPage((current) => current + 1)}>التالي</button>
      </nav>}
    </main>
  );
}
