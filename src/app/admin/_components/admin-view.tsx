"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers";
import { getAdminAnalytics, getProducts } from "@/lib/api";
import { money } from "@/lib/format";
import type { Product, UserAnalytics } from "@/lib/types";

export default function AdminView() {
  const router = useRouter();
  const { user, loading: authLoading } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [analytics, setAnalytics] = useState<UserAnalytics[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState("");
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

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

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    getAdminAnalytics()
      .then((data) => {
        if (active) setAnalytics(data);
      })
      .catch((caught: unknown) => {
        if (active)
          setAnalyticsError(
            caught instanceof Error
              ? caught.message
              : "Unable to load user analytics.",
          );
      })
      .finally(() => {
        if (active) setAnalyticsLoading(false);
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
      <section className="table-wrap analytics-panel" dir="rtl">
        <h2>تحليلات المستخدمين</h2>
        <p>ملخص نشاط المستخدمين وتفضيلاتهم في المتجر.</p>
        {analyticsLoading && <p role="status">جارٍ تحميل التحليلات…</p>}
        {analyticsError && (
          <p className="field-error" role="alert">
            {analyticsError}
          </p>
        )}
        {!analyticsLoading && !analyticsError && analytics.length === 0 && (
          <div className="empty">
            <h3>لا توجد بيانات نشاط بعد</h3>
            <p>ستظهر التحليلات هنا بعد تفاعل المستخدمين مع المتجر.</p>
          </div>
        )}
        {!analyticsLoading && !analyticsError && analytics.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>المستخدم</th>
                <th>إجمالي الأحداث</th>
                <th>المشاهدات</th>
                <th>إضافات للسلة</th>
                <th>المشتريات</th>
                <th>الإيرادات</th>
                <th>آخر نشاط</th>
              </tr>
            </thead>
            <tbody>
              {analytics.map((entry) => (
                <AnalyticsRows
                  key={entry.userId}
                  entry={entry}
                  expanded={expandedUser === entry.userId}
                  onToggle={() =>
                    setExpandedUser((current) =>
                      current === entry.userId ? null : entry.userId,
                    )
                  }
                />
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

function AnalyticsRows({
  entry,
  expanded,
  onToggle,
}: {
  entry: UserAnalytics;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onToggle();
          }
        }}
        tabIndex={0}
        aria-expanded={expanded}
        className="analytics-row"
      >
        <td>
          <b>{entry.name}</b>
          <br />
          <small>{entry.email}</small>
        </td>
        <td>{entry.totalEvents}</td>
        <td>{entry.views}</td>
        <td>{entry.cartAdds}</td>
        <td>{entry.purchases}</td>
        <td>{money(entry.revenue)}</td>
        <td>{new Date(entry.lastActiveAt).toLocaleString("ar-EG")}</td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={7}>
            <div className="analytics-details">
              <AnalyticsList
                title="أكثر المنتجات تفاعلاً"
                items={entry.topProducts.map(
                  (item) => `${item.name} (${item.count})`,
                )}
              />
              <AnalyticsList
                title="أكثر الفئات"
                items={entry.topCategories.map(
                  (item) => `${item.category} (${item.count})`,
                )}
              />
              <AnalyticsList
                title="أكثر كلمات البحث"
                items={entry.topSearchTerms.map(
                  (item) => `${item.term} (${item.count})`,
                )}
              />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function AnalyticsList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <b>{title}</b>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <small>لا توجد بيانات</small>
      )}
    </div>
  );
}
