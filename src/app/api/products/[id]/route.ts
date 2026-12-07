import { getDb } from "@/lib/db";
import type { ProductDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";
import { optionalUser } from "@/lib/auth";
import { productInputSchema } from "@/lib/product-schema";
import { buildProductSearchText } from "@/lib/product-search";
import { recountTaxonomy } from "@/lib/product-taxonomy";
import { withReviewRatings } from "@/lib/reviews";
import type { NextRequest } from "next/server";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/products/[id]">,
) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    const product = await db
      .collection<ProductDocument>("products")
      .findOne({ _id: id }, { projection: { _id: 0, searchText: 0 } });
    if (!product) return failure("Product not found.", 404);
    const [rated] = await withReviewRatings(db, [product]);
    return success({ product: rated }, 1);
  } catch {
    return internalError();
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    if (user.role !== "admin") return failure("Admin access required.", 403);
    const { id } = await context.params;
    const parsed = productInputSchema.partial().safeParse(await request.json());
    if (!parsed.success) return failure(parsed.error.issues[0]?.message ?? "Invalid product.", 400);
    if (parsed.data.id !== undefined && parsed.data.id !== id)
      return failure("Product slug cannot be changed.", 400);
    const updates = { ...parsed.data };
    delete updates.id;
    if (Object.keys(updates).length === 0) return failure("No product fields to update.", 400);
    const update: Record<string, unknown> = { ...updates };
    const db = await getDb();
    const current = await db.collection<ProductDocument>("products").findOne({ _id: id });
    if (!current) return failure("Product not found.", 404);
    const stockStatus = updates.stockStatus ?? current.stockStatus;
    const stock = updates.stock ?? current.stock;
    update.inStock = stockStatus === "in_stock" && stock > 0;
    update.searchText = buildProductSearchText({
      name: updates.name ?? current.name,
      brand: updates.brand ?? current.brand,
      category: updates.category ?? current.category,
    });
    const result = await db.collection<ProductDocument>("products").findOneAndUpdate(
      { _id: id },
      { $set: update },
      { returnDocument: "after", projection: { _id: 0, inStock: 0, searchText: 0 } },
    );
    if (!result) return failure("Product not found.", 404);
    await recountTaxonomy(db);
    return success({ product: result }, 1);
  } catch {
    return internalError();
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    if (user.role !== "admin") return failure("Admin access required.", 403);
    const { id } = await context.params;
    const db = await getDb();
    const result = await db.collection<ProductDocument>("products").deleteOne({ _id: id });
    if (!result.deletedCount) return failure("Product not found.", 404);
    await db
      .collection<{ items: Array<{ productId: string; count: number }> }>("carts")
      .updateMany({ "items.productId": id }, { $pull: { items: { productId: id } } });
    await db
      .collection<{ items: string[] }>("wishlists")
      .updateMany({ items: id }, { $pull: { items: id } });
    await recountTaxonomy(db);
    return success({ deleted: true }, 1);
  } catch {
    return internalError();
  }
}
