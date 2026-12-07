"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers";
import {
  getOrders,
  getProduct,
} from "@/lib/api";
import { money } from "@/lib/format";
import type { Order, OrderStatus, Product } from "@/lib/types";
import { ProductCard } from "@/components/product-card";

const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Placed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function DashboardView() {
  const router = useRouter();
  const { user, recentlyViewed, signOut, loading: authLoading } = useStore();
  const [recent, setRecent] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, router, user]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    const recentPromise = Promise.all(
      recentlyViewed.slice(0, 4).map((id) => getProduct(id)),
    );
    Promise.all([recentPromise, getOrders()])
      .then(([recentItems, orderItems]) => {
        if (!active) return;
        setRecent(recentItems);
        setOrders(orderItems);
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "We couldn't load your account.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, recentlyViewed, user]);

  if (authLoading || (user && loading))
    return (
      <main className="page wrap" role="status">
        Loading your account…
      </main>
    );
  if (!user) return null;
  if (error)
    return (
      <main className="page wrap">
        <p className="field-error" role="alert">
          {error}
        </p>
      </main>
    );

  return (
    <main className="page wrap">
      <span className="eyebrow">Your Electro Hub account</span>
      <h1>Good to see you, {user.name}.</h1>
      <p>Everything that makes your day better, in one place.</p>
      <div className="dash-stats">
        <div>
          <small>Member since</small>
          <b>{new Date(user.createdAt).getFullYear()}</b>
        </div>
        <div>
          <small>Recently viewed</small>
          <b>{recent.length} products</b>
        </div>
        <div>
          <small>Account</small>
          <b>{user.email}</b>
        </div>
        <button
          onClick={() =>
            void signOut()
              .then(() => router.replace("/login"))
              .catch(() => undefined)
          }
        >
          Sign out
        </button>
      </div>
      {orders.length > 0 && (
        <section className="section table-wrap orders-table">
          <h2>Recent orders</h2>
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Status</th>
                <th>Items</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td title={order.id}>#{order.id.slice(-6).toUpperCase()}</td>
                  <td>{new Date(order.createdAt).toLocaleDateString("en-GB")}</td>
                  <td>
                    <span className="order-status" data-status={order.status}>
                      {STATUS_LABELS[order.status] ?? "Placed"}
                    </span>
                  </td>
                  <td>
                    {order.items.reduce((sum, item) => sum + item.count, 0)}
                  </td>
                  <td>{money(order.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Pick up where you left off</span>
            <h2>Recently viewed.</h2>
          </div>
        </div>
        {recent.length ? (
          <div className="product-grid">
            {recent.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty compact">
            <p>Products you visit will show up here.</p>
            <Link href="/products">Explore products</Link>
          </div>
        )}
      </section>
    </main>
  );
}
