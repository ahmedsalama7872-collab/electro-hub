import { z } from "zod";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { loadCart } from "@/lib/cart-data";
import type { CartDocument, ProductDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

const productBody = z.object({ productId: z.string().trim().min(1) });

export async function GET(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const items = await loadCart(await getDb(), user._id);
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
    const carts = db.collection<CartDocument>("carts");
    const now = new Date();
    await carts.updateOne(
      { userId: user._id },
      { $setOnInsert: { userId: user._id, items: [], updatedAt: now } },
      { upsert: true },
    );
    const updated = await carts.updateOne(
      { userId: user._id, "items.productId": parsed.data.productId },
      { $inc: { "items.$.count": 1 }, $set: { updatedAt: now } },
    );
    if (updated.matchedCount === 0) {
      await carts.updateOne(
        { userId: user._id },
        {
          $push: { items: { productId: parsed.data.productId, count: 1 } },
          $set: { updatedAt: now },
        },
      );
    }
    const items = await loadCart(db, user._id);
    return success({ items }, items.length, 201);
  } catch {
    return internalError();
  }
}
