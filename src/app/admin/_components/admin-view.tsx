"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers";
import { createProduct, deleteProduct, getAdminAnalytics, getProducts, updateProduct } from "@/lib/api";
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
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({ id: "", name: "", brand: "", category: "", description: "", price: "", image: "", stock: "0" });

  async function refreshProducts() {
    const page = await getProducts({ limit: 100 });
    setProducts(page.items);
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMutationError(""); setSaving(true);
    try {
      await createProduct({
        id: draft.id.trim().toLowerCase(), name: draft.name.trim(), brand: draft.brand.trim(), category: draft.category.trim(), description: draft.description.trim(),
        price: Number(draft.price), old: null, rating: 0, stock: Number(draft.stock), stockStatus: Number(draft.stock) > 0 ? "in_stock" : "out_of_stock", priceStatus: "available", tag: "", image: draft.image.trim(), images: [draft.image.trim()], features: [],
      });
      setDraft({ id: "", name: "", brand: "", category: "", description: "", price: "", image: "", stock: "0" });
      await refreshProducts();
    } catch (caught) { setMutationError(caught instanceof Error ? caught.message : "تعذر إنشاء المنتج."); }
    finally { setSaving(false); }
  }

  async function savePrice(id: string) {
    setMutationError(""); setSaving(true);
    try { await updateProduct(id, { price: Number(editPrice) }); setEditingPrice(null); await refreshProducts(); }
    catch (caught) { setMutationError(caught instanceof Error ? caught.message : "تعذر تحديث المنتج."); }
    finally { setSaving(false); }
  }

  async function removeProduct(id: string, name: string) {
    if (!window.confirm(`هل تريد حذف «${name}»؟ لا يمكن التراجع عن ذلك.`)) return;
    setMutationError(""); setSaving(true);
    try { await deleteProduct(id); await refreshProducts(); }
    catch (caught) { setMutationError(caught instanceof Error ? caught.message : "تعذر حذف المنتج."); }
    finally { setSaving(false); }
  }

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
              : "تعذر تحميل المنتجات.",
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
              : "تعذر تحميل تحليلات المستخدمين.",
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
        جارٍ تحميل لوحة الإدارة…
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
      <span className="eyebrow">نظرة عامة على المتجر</span>
      <h1>أهلاً، {user.name}.</h1>
      <p>ملخص واضح لأداء متجرك.</p>
      <div className="admin-stats">
        <div>
          <small>منتجات الكتالوج</small>
          <b>{products.length}</b>
          <span>المنتجات المحملة</span>
        </div>
        <div>
          <small>إيرادات تقديرية</small>
          <b>{money(revenue)}</b>
          <span>بيانات تجريبية</span>
        </div>
        <div>
          <small>متوفر بالمخزون</small>
          <b>
            {
              products.filter((product) => product.stockStatus === "in_stock")
                .length
            }
          </b>
          <span>جاهز للشحن</span>
        </div>
        <div>
          <small>متوسط التقييم</small>
          <b>★ 4.6</b>
          <span>From customer reviews</span>
        </div>
      </div>
      <div className="table-wrap">
        <h2>كتالوج المنتجات</h2>
        <form className="admin-product-form" onSubmit={submitProduct}>
          <h3>إضافة منتج</h3>
          <div className="admin-product-fields">
            <input required placeholder="المعرّف (مثال: pixel-9)" value={draft.id} onChange={(e) => setDraft({ ...draft, id: e.target.value })} />
            <input required placeholder="اسم المنتج" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <input required placeholder="العلامة التجارية" value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} />
            <input required placeholder="الفئة" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
            <input required type="number" min="1" step="1" placeholder="السعر (جنيه)" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
            <input required type="number" min="0" step="1" placeholder="المخزون" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} />
            <input required type="url" placeholder="رابط الصورة" value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} />
            <input required placeholder="الوصف" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          </div>
          <button className="btn" disabled={saving}>{saving ? "جارٍ الحفظ…" : "إضافة المنتج"}</button>
        </form>
        {mutationError && <p className="field-error" role="alert">{mutationError}</p>}
        <table>
          <thead>
            <tr>
              <th>المنتج</th>
              <th>الفئة</th>
              <th>السعر</th>
              <th>المخزون</th>
              <th>الحالة</th>
              <th>الإجراءات</th>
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
                <td>{editingPrice === product.id ? <input aria-label={`Price for ${product.name}`} type="number" min="1" step="1" value={editPrice} onChange={(event) => setEditPrice(event.target.value)} /> : money(product.price)}</td>
                <td>{product.stock}</td>
                <td>
                  <span className="status">
                    {product.stockStatus === "in_stock"
                      ? "متوفر"
                      : "تحقق من المخزون"}
                  </span>
                </td>
              <td className="admin-actions">{editingPrice === product.id ? <><button type="button" disabled={saving} onClick={() => void savePrice(product.id)}>حفظ</button><button type="button" onClick={() => setEditingPrice(null)}>إلغاء</button></> : <button type="button" onClick={() => { setEditingPrice(product.id); setEditPrice(String(product.price)); }}>تعديل السعر</button>} <button type="button" disabled={saving} onClick={() => void removeProduct(product.id, product.name)}>حذف</button></td>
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
