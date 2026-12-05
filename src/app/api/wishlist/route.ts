import { z } from "zod";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ProductDocument, WishlistDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

const productBody = z.object({ productId: z.string().trim().min(1) });

async function wishlistData(userId: WishlistDocument["userId"]) {
  const db = await getDb();
  const wishlist = await db
    .collection<WishlistDocument>("wishlists")
    .findOne({ userId });
  if (!wishlist?.items.length) return [];
  return db
    .collection<ProductDocument>("products")
    .find({ _id: { $in: wishlist.items } }, { projection: { _id: 0 } })
    .toArray();
}

export async function GET(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const items = await wishlistData(user._id);
    return success({ items }, items.length);
  } catch {
    return internalError();
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const body: unknown = await request.json().catch(() => null);
    const parsed = productBody.safeParse(body);
    if (!parsed.success) {
      return failure(
        parsed.error.issues[0]?.message ?? "Invalid product.",
        400,
      );
    }
    const db = await getDb();
    const product = await db.collection<ProductDocument>("products").findOne({
      _id: parsed.data.productId,
    });
    if (!product) return failure("Product not found.", 404);
    await db.collection<WishlistDocument>("wishlists").updateOne(
      { userId: user._id },
      {
        $setOnInsert: { userId: user._id, items: [] },
        $set: { updatedAt: new Date() },
      },
      { upsert: true },
    );
    await db.collection<WishlistDocument>("wishlists").updateOne(
      { userId: user._id },
      {
        $addToSet: { items: parsed.data.productId },
        $set: { updatedAt: new Date() },
      },
    );
    const items = await wishlistData(user._id);
    return success({ items }, items.length, 201);
  } catch {
    return internalError();
  }
}
