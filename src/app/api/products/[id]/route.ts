import { getDb } from "@/lib/db";
import type { ProductDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/products/[id]">,
) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    const product = await db
      .collection<ProductDocument>("products")
      .findOne({ _id: id }, { projection: { _id: 0 } });
    if (!product) return failure("Product not found.", 404);
    return success({ product }, 1);
  } catch {
    return internalError();
  }
}
