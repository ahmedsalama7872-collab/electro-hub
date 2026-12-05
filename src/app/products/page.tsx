import { Suspense } from "react";
import Catalog from "@/app/products/_components/catalog";
export default function ProductsPage() {
  return (
    <Suspense fallback={<main className="page wrap">Loading products…</main>}>
      <Catalog />
    </Suspense>
  );
}
