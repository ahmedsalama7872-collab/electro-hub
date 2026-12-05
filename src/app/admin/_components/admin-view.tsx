"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers";
import { getProducts } from "@/lib/api";
import { money } from "@/lib/format";
import type { Product } from "@/lib/types";

export default function AdminView() {
  const router = useRouter();
  const { user, loading: authLoading } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user?.role !== "admin") router.replace("/login");
  }, [authLoading, router, user]);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    getProducts({ limit: 100 })
      .then((page) => {
        if (active) setProducts(page.items);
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
  }, [authLoading, user]);

  if (authLoading || (user && user.role === "admin" && loading))
    return (
      <main className="page wrap" role="status">
        Loading admin dashboard…
      </main>
    );
  if (!user || user.role !== "admin") return null;
  if (error)
    return (
      <main className="page wrap">
        <p className="field-error" role="alert">
          {error}
        </p>
      </main>
    );

  const revenue = products
    .slice(0, 8)
    .reduce((sum, product) => sum + product.price, 0);
  return (
    <main className="page wrap">
      <span className="eyebrow">STORE OVERVIEW</span>
      <h1>Good morning, {user.name}.</h1>
      <p>A clear view of your store at a glance.</p>
      <div className="admin-stats">
        <div>
          <small>CATALOG PRODUCTS</small>
          <b>{products.length}</b>
          <span>Catalog items loaded</span>
        </div>
        <div>
          <small>MOCK REVENUE</small>
          <b>{money(revenue)}</b>
          <span>Sample data</span>
        </div>
        <div>
          <small>IN STOCK</small>
          <b>
            {
              products.filter((product) => product.stockStatus === "in_stock")
                .length
            }
          </b>
          <span>Ready to ship</span>
        </div>
        <div>
          <small>AVERAGE RATING</small>
          <b>★ 4.6</b>
          <span>From customer reviews</span>
        </div>
      </div>
      <div className="table-wrap">
        <h2>Product catalog</h2>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {products.slice(0, 30).map((product) => (
              <tr key={product.id}>
                <td>
                  <div className="table-product">
                    <img src={product.image} alt="" />
                    <span>
                      <b>{product.name}</b>
                      <small>
                        {product.brand} · {product.id}
                      </small>
                    </span>
                  </div>
                </td>
                <td>{product.category}</td>
                <td>{money(product.price)}</td>
                <td>{product.stock}</td>
                <td>
                  <span className="status">
                    {product.stockStatus === "in_stock"
                      ? "In stock"
                      : "Check stock"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
