"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers";
import LiveOrdersPanel from "@/app/admin/_components/orders-panel";
import { createProduct, deleteProduct, getAdminAnalytics, getBrands, getCategories, getProducts, updateProduct } from "@/lib/api";
import { money } from "@/lib/format";
import type { Brand, Category, Product, UserAnalytics } from "@/lib/types";

const PAGE_SIZE = 24;

const emptyDraft = {
  id: "", name: "", brand: "", category: "", description: "", price: "", rating: "", stock: "0",
  images: [""] as string[], features: [""] as string[],
};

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
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [page, setPage] = useState(1);
  const [numberOfPages, setNumberOfPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageLoading, setPageLoading] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);

  async function loadPage(target: number) {
    let result = await getProducts({ page: target, limit: PAGE_SIZE });
    const lastPage = Math.max(1, result.metadata.numberOfPages);
    if (result.metadata.currentPage > lastPage) {
      result = await getProducts({ page: lastPage, limit: PAGE_SIZE });
    }
    setProducts(result.items);
    setTotal(result.metadata.total);
    setNumberOfPages(Math.max(1, result.metadata.numberOfPages));
    setPage(result.metadata.currentPage);
  }

  async function refreshProducts() {
    await loadPage(page);
  }

  async function goToPage(target: number) {
    setMutationError(""); setPageLoading(true);
    try { await loadPage(target); }
    catch (caught) { setMutationError(caught instanceof Error ? caught.message : "We couldn't load products."); }
    finally { setPageLoading(false); }
  }

  function updateDraftImages(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      images: current.images.map((image, position) => (position === index ? value : image)),
    }));
  }

  function updateDraftFeatures(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      features: current.features.map((feature, position) => (position === index ? value : feature)),
    }));
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMutationError(""); setSaving(true);
    try {
      const images = draft.images.map((value) => value.trim()).filter(Boolean);
      if (!images.length) throw new Error("Add at least one image URL.");
      await createProduct({
        id: draft.id.trim().toLowerCase(), name: draft.name.trim(), brand: draft.brand, category: draft.category,
        description: draft.description.trim(), price: Number(draft.price), old: null,
        rating: draft.rating.trim() ? Number(draft.rating) : 0,
        stock: Number(draft.stock), stockStatus: Number(draft.stock) > 0 ? "in_stock" : "out_of_stock", priceStatus: "available", tag: "",
        image: images[0], images, features: draft.features.map((feature) => feature.trim()).filter(Boolean),
      });
      setDraft(emptyDraft);
      await refreshProducts();
    } catch (caught) { setMutationError(caught instanceof Error ? caught.message : "We couldn't create the product."); }
    finally { setSaving(false); }
  }

  async function savePrice(id: string) {
    setMutationError(""); setSaving(true);
    try { await updateProduct(id, { price: Number(editPrice) }); setEditingPrice(null); await refreshProducts(); }
    catch (caught) { setMutationError(caught instanceof Error ? caught.message : "We couldn't update the product."); }
    finally { setSaving(false); }
  }

  async function removeProduct(id: string, name: string) {
    if (!window.confirm(`Delete “${name}”? This can't be undone.`)) return;
    setMutationError(""); setSaving(true);
    try { await deleteProduct(id); await refreshProducts(); }
    catch (caught) { setMutationError(caught instanceof Error ? caught.message : "We couldn't delete the product."); }
    finally { setSaving(false); }
  }

  useEffect(() => {
    if (!authLoading && user?.role !== "admin") router.replace("/login");
  }, [authLoading, router, user]);

  useEffect(() => {
    if (authLoading || user?.role !== "admin") return;
    let active = true;
    getProducts({ page: 1, limit: PAGE_SIZE })
      .then((result) => {
        if (!active) return;
        setProducts(result.items);
        setTotal(result.metadata.total);
        setNumberOfPages(Math.max(1, result.metadata.numberOfPages));
        setPage(result.metadata.currentPage);
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "We couldn't load products.",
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
    Promise.all([getCategories(), getBrands()])
      .then(([categoryItems, brandItems]) => {
        if (!active) return;
        setCategories(categoryItems);
        setBrands(brandItems);
      })
      .catch(() => undefined);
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
              : "We couldn't load user analytics.",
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
        Loading the admin dashboard…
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

  const rated = products.filter((product) => product.rating > 0);
  const averageRating = rated.length
    ? (
        rated.reduce((sum, product) => sum + product.rating, 0) / rated.length
      ).toFixed(1)
    : "-";
  return (
    <main className="page wrap">
      <span className="eyebrow">Store overview</span>
      <h1>Welcome, {user.name}.</h1>
      <p>A clear summary of how your store is doing.</p>
      <div className="admin-stats">
        <div>
          <small>Catalog products</small>
          <b>{total}</b>
          <span>Total in catalog</span>
        </div>
        <div>
          <small>In stock</small>
          <b>
            {
              products.filter((product) => product.stockStatus === "in_stock")
                .length
            }
          </b>
          <span>On this page</span>
        </div>
        <div>
          <small>Average rating</small>
          <b>★ {averageRating}</b>
          <span>On this page</span>
        </div>
      </div>
      <LiveOrdersPanel />
      <div className="table-wrap">
        <h2>Product catalog</h2>
        <form className="admin-product-form" onSubmit={submitProduct}>
          <h3>Add a product</h3>
          <div className="admin-product-fields">
            <input required placeholder="ID (for example: pixel-9)" value={draft.id} onChange={(e) => setDraft({ ...draft, id: e.target.value })} />
            <input required placeholder="Product name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <select required aria-label="Brand" value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })}>
              <option value="">Choose a brand</option>
              {brands.map((brand) => (
                <option key={brand.name} value={brand.name}>{brand.name}</option>
              ))}
            </select>
            <select required aria-label="Category" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.name} value={category.name}>{category.name}</option>
              ))}
            </select>
            <input required type="number" min="1" step="1" placeholder="Price (EGP)" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
            <input required type="number" min="0" step="1" placeholder="Stock" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} />
            <input type="number" min="0" max="5" step="0.1" placeholder="Rating (0 to 5)" value={draft.rating} onChange={(e) => setDraft({ ...draft, rating: e.target.value })} />
            <input required placeholder="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            {draft.images.map((image, index) => (
              <div className="admin-repeat" key={`image-${index}`}>
                <input
                  required={index === 0}
                  type="url"
                  placeholder={index === 0 ? "Main image URL" : "Additional image URL"}
                  value={image}
                  onChange={(e) => updateDraftImages(index, e.target.value)}
                />
                {draft.images.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => setDraft((current) => ({
                      ...current,
                      images: current.images.filter((_, position) => position !== index),
                    }))}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="admin-repeat-add"
              onClick={() => setDraft((current) => ({ ...current, images: [...current.images, ""] }))}
            >
              Add image
            </button>
            {draft.features.map((feature, index) => (
              <div className="admin-repeat" key={`feature-${index}`}>
                <input
                  placeholder={`Feature ${index + 1}`}
                  value={feature}
                  onChange={(e) => updateDraftFeatures(index, e.target.value)}
                />
                {draft.features.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove feature"
                    onClick={() => setDraft((current) => ({
                      ...current,
                      features: current.features.filter((_, position) => position !== index),
                    }))}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="admin-repeat-add"
              onClick={() => setDraft((current) => ({ ...current, features: [...current.features, ""] }))}
            >
              Add feature
            </button>
          </div>
          <button className="btn" disabled={saving}>{saving ? "Saving…" : "Add product"}</button>
        </form>
        {mutationError && <p className="field-error" role="alert">{mutationError}</p>}
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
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
                      ? "In stock"
                      : "Check stock"}
                  </span>
                </td>
              <td className="admin-actions">{editingPrice === product.id ? <><button type="button" disabled={saving} onClick={() => void savePrice(product.id)}>Save</button><button type="button" onClick={() => setEditingPrice(null)}>Cancel</button></> : <button type="button" onClick={() => { setEditingPrice(product.id); setEditPrice(String(product.price)); }}>Edit price</button>} <button type="button" disabled={saving} onClick={() => void removeProduct(product.id, product.name)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {numberOfPages > 1 && (
          <nav className="catalog-pagination" aria-label="Product pages">
            <button type="button" disabled={pageLoading || page <= 1} onClick={() => void goToPage(page - 1)}>Previous</button>
            <span>Page {page} of {numberOfPages}</span>
            <button type="button" disabled={pageLoading || page >= numberOfPages} onClick={() => void goToPage(page + 1)}>Next</button>
          </nav>
        )}
      </div>
      <section className="table-wrap analytics-panel">
        <h2>User analytics</h2>
        <p>A summary of how people browse and what they like.</p>
        {analyticsLoading && <p role="status">Loading analytics…</p>}
        {analyticsError && (
          <p className="field-error" role="alert">
            {analyticsError}
          </p>
        )}
        {!analyticsLoading && !analyticsError && analytics.length === 0 && (
          <div className="empty">
            <h3>No activity yet</h3>
            <p>Analytics will appear here once people start browsing.</p>
          </div>
        )}
        {!analyticsLoading && !analyticsError && analytics.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Total events</th>
                <th>Views</th>
                <th>Cart adds</th>
                <th>Purchases</th>
                <th>Revenue</th>
                <th>Last active</th>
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
        <td>{new Date(entry.lastActiveAt).toLocaleString("en-GB")}</td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={7}>
            <div className="analytics-details">
              <AnalyticsList
                title="Most engaged products"
                items={entry.topProducts.map(
                  (item) => `${item.name} (${item.count})`,
                )}
              />
              <AnalyticsList
                title="Top categories"
                items={entry.topCategories.map(
                  (item) => `${item.category} (${item.count})`,
                )}
              />
              <AnalyticsList
                title="Top search terms"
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
        <small>No data yet</small>
      )}
    </div>
  );
}
