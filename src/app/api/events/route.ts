import { ObjectId } from "mongodb";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guestIdFromRequest } from "@/lib/guest";
import type { EventDocument, ProductDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

const productEvent = z.object({
  productId: z.string().trim().min(1),
  type: z.enum(["view", "cart", "purchase", "wishlist"]),
  action: z.enum(["add", "remove"]).optional(),
});
const searchEvent = z.object({
  type: z.literal("search"),
  term: z.string().trim().min(1).max(200),
  resultCount: z.number().int().nonnegative(),
  productIds: z.array(z.string().trim().min(1)).max(12).optional(),
});
const eventBody = z.union([productEvent, searchEvent]);

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = eventBody.safeParse(body);
    if (!parsed.success) {
      return failure(parsed.error.issues[0]?.message ?? "Invalid event.", 400);
    }
    const user = await optionalUser(request);
    // Signed-out visitors get an anonymous id from the browser, so their
    // searches and views can still shape recommendations.
    const guestId = user ? null : guestIdFromRequest(request);
    const db = await getDb();
    const scope = user
      ? { userId: user._id }
      : guestId
        ? { guestId }
        : null;

    if (parsed.data.type === "search" && scope) {
      const previousSearch = await db
        .collection<EventDocument>("events")
        .findOne(
          { ...scope, type: "search" },
          { sort: { ts: -1 }, projection: { term: 1 } },
        );
      if (previousSearch?.term === parsed.data.term) {
        return success({ skipped: true }, 0);
      }
    }

    if (parsed.data.type !== "search") {
      const productExists = await db
        .collection<ProductDocument>("products")
        .findOne({ _id: parsed.data.productId }, { projection: { _id: 1 } });
      if (!productExists) return failure("Product not found.", 404);
    }

    const event: EventDocument = {
      _id: new ObjectId(),
      type: parsed.data.type,
      userId: user?._id ?? null,
      ...(guestId ? { guestId } : {}),
      ts: new Date(),
      ...(parsed.data.type === "search"
        ? {
            term: parsed.data.term,
            resultCount: parsed.data.resultCount,
            ...(parsed.data.productIds?.length
              ? { productIds: parsed.data.productIds }
              : {}),
          }
        : { productId: parsed.data.productId }),
      ...(parsed.data.type === "wishlist"
        ? { action: parsed.data.action ?? "add" }
        : {}),
    };
    await db.collection<EventDocument>("events").insertOne(event);
    return success(
      { event: { ...event, id: event._id.toHexString() } },
      1,
      201,
    );
  } catch {
    return internalError();
  }
}
