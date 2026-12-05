"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers";
import { getOrders, getProduct, getProducts } from "@/lib/api";
import { money } from "@/lib/format";
import type { Order, Product } from "@/lib/types";
import { ProductCard } from "@/components/product-card";

export default function DashboardView() {
  const router = useRouter();
  const { user, recentlyViewed, signOut, loading: authLoading } = useStore();
  const [recent, setRecent] = useState<Product[]>([]);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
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
    Promise.all([recentPromise, getProducts({ limit: 4 }), getOrders()])
      .then(([recentItems, productPage, orderItems]) => {
        if (!active) return;
        setRecent(recentItems);
        setRecommendations(productPage.items);
        setOrders(orderItems);
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load your dashboard.",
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
        Loading your dashboard…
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
      <span className="eyebrow">YOUR ELECTRO HUB</span>
      <h1>Good to see you, {user.name}.</h1>
      <p>Your home for the things that make every day a little better.</p>
      <div className="dash-stats">
        <div>
          <small>MEMBER SINCE</small>
          <b>{new Date(user.createdAt).getFullYear()}</b>
        </div>
        <div>
          <small>RECENTLY VIEWED</small>
          <b>{recent.length} products</b>
        </div>
        <div>
          <small>YOUR ACCOUNT</small>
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
        <section className="section table-wrap">
          <h2>Recent orders</h2>
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Items</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{new Date(order.createdAt).toLocaleDateString()}</td>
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
            <span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span>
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
            <Link href="/products">Explore products →</Link>
          </div>
        )}
      </section>
      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">GOOD THINGS, PICKED FOR YOU</span>
            <h2>Recommendations.</h2>
          </div>
        </div>
        {recommendations.length ? (
          <div className="product-grid">
            {recommendations.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <p>No recommendations are available right now.</p>
        )}
      </section>
    </main>
  );
}
