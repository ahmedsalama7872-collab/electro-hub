import { ObjectId } from "mongodb";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { failure, internalError, success } from "@/lib/api-response";
import { getDb } from "@/lib/db";
import type { OrderDocument } from "@/lib/models";
import { ORDER_STATUSES } from "@/lib/types";

const statusBody = z.object({ status: z.enum(ORDER_STATUSES) });

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    if (user.role !== "admin") return failure("Admin access required.", 403);
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) return failure("Order not found.", 404);
    const parsed = statusBody.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure("Choose a valid order status.", 400);

    const updated = await (await getDb())
      .collection<OrderDocument>("orders")
      .findOneAndUpdate(
        { _id: new ObjectId(id) },
        {
          $set: {
            status: parsed.data.status,
            statusUpdatedAt: new Date(),
            statusUpdatedBy: user._id,
          },
        },
        {
          returnDocument: "after",
          projection: { items: 1, total: 1, createdAt: 1, status: 1 },
        },
      );
    if (!updated) return failure("Order not found.", 404);

    return success(
      { order: { id, status: updated.status ?? parsed.data.status } },
      1,
    );
  } catch {
    return internalError();
  }
}
