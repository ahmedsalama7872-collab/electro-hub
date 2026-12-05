import type { Db, ObjectId } from "mongodb";
import type { CartDocument, ProductDocument } from "@/lib/models";

export async function loadCart(db: Db, userId: ObjectId) {
  const cart = await db.collection<CartDocument>("carts").findOne({ userId });
  if (!cart?.items.length) return [];
  const productIds = cart.items.map((item) => item.productId);
  const products = await db
    .collection<ProductDocument>("products")
    .find({ _id: { $in: productIds } }, { projection: { _id: 0 } })
    .toArray();
  const byId = new Map(products.map((product) => [product.id, product]));
  return cart.items.flatMap((item) => {
    const product = byId.get(item.productId);
    return product
      ? [{ productId: item.productId, count: item.count, product }]
      : [];
  });
}
