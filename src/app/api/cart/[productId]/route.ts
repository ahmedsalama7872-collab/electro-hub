import { z } from "zod";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { loadCart } from "@/lib/cart-data";
import type { CartDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

const countBody = z.object({ count: z.number().int().min(1).max(99) });

export async function PUT(
  request: NextRequest,
  context: RouteContext<"/api/cart/[productId]">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { productId } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const parsed = countBody.safeParse(body);
    if (!parsed.success) {
      return failure(parsed.error.issues[0]?.message ?? "Invalid count.", 400);
    }
    const db = await getDb();
    const result = await db.collection<CartDocument>("carts").updateOne(
      { userId: user._id, "items.productId": productId },
      {
        $set: {
          "items.$.count": parsed.data.count,
          updatedAt: new Date(),
        },
      },
    );
    if (result.matchedCount === 0) return failure("Cart item not found.", 404);
    const items = await loadCart(db, user._id);
    return success({ items }, items.length);
  } catch {
    return internalError();
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<"/api/cart/[productId]">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { productId } = await context.params;
    const db = await getDb();
    await db
      .collection<CartDocument>("carts")
      .updateOne(
        { userId: user._id },
        { $pull: { items: { productId } }, $set: { updatedAt: new Date() } },
      );
    const items = await loadCart(db, user._id);
    return success({ items }, items.length);
  } catch {
    return internalError();
  }
}
