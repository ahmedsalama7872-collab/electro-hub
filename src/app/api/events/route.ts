import { ObjectId } from "mongodb";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { EventDocument, ProductDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

const eventBody = z.object({
  productId: z.string().trim().min(1),
  type: z.enum(["view", "cart", "purchase"]),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = eventBody.safeParse(body);
    if (!parsed.success) {
      return failure(parsed.error.issues[0]?.message ?? "Invalid event.", 400);
    }
    const db = await getDb();
    const productExists = await db
      .collection<ProductDocument>("products")
      .findOne({ _id: parsed.data.productId }, { projection: { _id: 1 } });
    if (!productExists) return failure("Product not found.", 404);
    const user = await optionalUser(request);
    const event: EventDocument = {
      _id: new ObjectId(),
      productId: parsed.data.productId,
      type: parsed.data.type,
      userId: user?._id ?? null,
      ts: new Date(),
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
