"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import products from "@/data/products.json";
import { money } from "@/lib/format";
import { useStore } from "@/components/providers";
export default function AdminView() {
  const router = useRouter();
  const { user, hydrated } = useStore();
  useEffect(() => {
    if (hydrated && user?.role !== "admin") router.replace("/login");
  }, [hydrated, router, user]);
  if (!hydrated || user?.role !== "admin") return null;
  const revenue = products.slice(0, 8).reduce((sum, p) => sum + p.price, 0);
  return (
    <main className="page wrap">
      <span className="eyebrow">STORE OVERVIEW</span>
      <h1>Good morning, Admin.</h1>
      <p>A clear view of your store at a glance.</p>
      <div className="admin-stats">
        <div>
          <small>CATALOG PRODUCTS</small>
          <b>{products.length}</b>
          <span>Across 10 categories</span>
        </div>
        <div>
          <small>MOCK REVENUE</small>
          <b>{money(revenue)}</b>
          <span>Sample data</span>
        </div>
        <div>
          <small>IN STOCK</small>
          <b>{products.filter((p) => p.stockStatus === "in_stock").length}</b>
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
            {products.slice(0, 30).map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="table-product">
                    <img src={p.image} alt="" />
                    <span>
                      <b>{p.name}</b>
                      <small>
                        {p.brand} · {p.id}
                      </small>
                    </span>
                  </div>
                </td>
                <td>{p.category}</td>
                <td>{money(p.price)}</td>
                <td>{p.stock}</td>
                <td>
                  <span className="status">
                    {p.stockStatus === "in_stock" ? "In stock" : "Check stock"}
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
