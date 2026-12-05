"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import products from "@/data/products.json";
import { useStore } from "@/components/providers";
import { ProductCard } from "@/components/product-card";
export default function DashboardView() {
  const router = useRouter();
  const { user, recentlyViewed, signOut, hydrated } = useStore();
  useEffect(() => {
    if (hydrated && !user) router.replace("/login");
  }, [hydrated, router, user]);
  if (!hydrated || !user) return null;
  const recent = products.filter((p) => recentlyViewed.includes(p.id));
  const recs = products.slice(8, 12);
  return (
    <main className="page wrap">
      <span className="eyebrow">YOUR ELECTRO HUB</span>
      <h1>Good to see you, {user.name}.</h1>
      <p>Your home for the things that make every day a little better.</p>
      <div className="dash-stats">
        <div>
          <small>MEMBER SINCE</small>
          <b>2024</b>
        </div>
        <div>
          <small>RECENTLY VIEWED</small>
          <b>{recent.length} products</b>
        </div>
        <div>
          <small>YOUR ACCOUNT</small>
          <b>{user.email}</b>
        </div>
        <button onClick={signOut}>Sign out</button>
      </div>
      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span>
            <h2>Recently viewed.</h2>
          </div>
        </div>
        {recent.length ? (
          <div className="product-grid">
            {recent.map((p) => (
              <ProductCard key={p.id} product={p} />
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
        <div className="product-grid">
          {recs.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </main>
  );
}
