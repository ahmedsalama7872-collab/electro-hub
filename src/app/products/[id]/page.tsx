import Detail from "@/app/products/[id]/_components/detail";
import products from "@/data/products.json";
export function generateStaticParams() {
  return products.map(({ id }) => ({ id }));
}
export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <Detail id={id} />;
}
