import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ProductDocument, WishlistDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

export async function DELETE(
  request: NextRequest,
  context: RouteContext<"/api/wishlist/[productId]">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { productId } = await context.params;
    const db = await getDb();
    await db
      .collection<WishlistDocument>("wishlists")
      .updateOne(
        { userId: user._id },
        { $pull: { items: productId }, $set: { updatedAt: new Date() } },
      );
    const wishlist = await db
      .collection<WishlistDocument>("wishlists")
      .findOne({ userId: user._id });
    const items = wishlist?.items.length
      ? await db
          .collection<ProductDocument>("products")
          .find({ _id: { $in: wishlist.items } }, { projection: { _id: 0 } })
          .toArray()
      : [];
    return success({ items }, items.length);
  } catch {
    return internalError();
  }
}
