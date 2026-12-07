import { Binary } from "mongodb";
import type { NextRequest } from "next/server";
import { failure, internalError, success } from "@/lib/api-response";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ReviewDocument } from "@/lib/models";
import {
  MAX_PHOTO_BYTES,
  PHOTO_CONTENT_TYPES,
  REVIEWS_COLLECTION,
  publicReview,
} from "@/lib/reviews";

const TOO_LARGE = "The photo must be 2 MB or smaller.";

export async function POST(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]/reviews/photo">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { id } = await context.params;
    const contentType = (request.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!PHOTO_CONTENT_TYPES.includes(contentType))
      return failure("Upload a JPEG, PNG or WebP photo.", 400);
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > MAX_PHOTO_BYTES)
      return failure(TOO_LARGE, 413);
    const bytes = Buffer.from(await request.arrayBuffer());
    if (!bytes.length) return failure("The photo was empty.", 400);
    if (bytes.length > MAX_PHOTO_BYTES) return failure(TOO_LARGE, 413);
    const db = await getDb();
    const updated = await db
      .collection<ReviewDocument>(REVIEWS_COLLECTION)
      .findOneAndUpdate(
        { productId: id, userId: user._id },
        {
          $set: {
            photo: {
              contentType,
              byteSize: bytes.length,
              updatedAt: new Date(),
              data: new Binary(bytes),
            },
          },
        },
        { returnDocument: "after", projection: { "photo.data": 0 } },
      );
    if (!updated)
      return failure("Write your review before adding a photo.", 404);
    return success({ review: publicReview(updated, user._id) }, 1);
  } catch {
    return internalError();
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]/reviews/photo">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { id } = await context.params;
    const db = await getDb();
    const result = await db
      .collection<ReviewDocument>(REVIEWS_COLLECTION)
      .updateOne(
        { productId: id, userId: user._id, photo: { $exists: true } },
        { $unset: { photo: "" } },
      );
    if (!result.matchedCount)
      return failure("There is no photo on your review.", 404);
    return success({ deleted: true }, 1);
  } catch {
    return internalError();
  }
}
