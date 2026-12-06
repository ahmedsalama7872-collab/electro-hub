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
import type { Order, Product } from "@/lib/types";
import { ProductCard } from "@/components/product-card";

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
              : "تعذر تحميل لوحة حسابك.",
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
        جارٍ تحميل لوحة حسابك…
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
      <span className="eyebrow">حسابك في Electro Hub</span>
      <h1>سعداء برؤيتك، {user.name}.</h1>
      <p>مكانك لكل ما يجعل يومك أفضل.</p>
      <div className="dash-stats">
        <div>
          <small>عضو منذ</small>
          <b>{new Date(user.createdAt).getFullYear()}</b>
        </div>
        <div>
          <small>شوهدت مؤخراً</small>
          <b>{recent.length} منتج</b>
        </div>
        <div>
          <small>حسابك</small>
          <b>{user.email}</b>
        </div>
        <button
          onClick={() =>
            void signOut()
              .then(() => router.replace("/login"))
              .catch(() => undefined)
          }
        >
          تسجيل الخروج
        </button>
      </div>
      {orders.length > 0 && (
        <section className="section table-wrap">
          <h2>الطلبات الأخيرة</h2>
          <table>
            <thead>
              <tr>
                <th>الطلب</th>
                <th>التاريخ</th>
                <th>المنتجات</th>
                <th>الإجمالي</th>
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
            <span className="eyebrow">تابع من حيث وصلت</span>
            <h2>شوهدت مؤخراً.</h2>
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
            <p>ستظهر هنا المنتجات التي تزورها.</p>
            <Link href="/products">اكتشف المنتجات ←</Link>
          </div>
        )}
      </section>
    </main>
  );
}
