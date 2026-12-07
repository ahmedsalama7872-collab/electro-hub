import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { failure, internalError } from "@/lib/api-response";
import { getDb } from "@/lib/db";
import type { ReviewDocument } from "@/lib/models";
import { REVIEWS_COLLECTION } from "@/lib/reviews";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/reviews/[id]/photo">,
) {
  try {
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) return failure("Review not found.", 404);
    const db = await getDb();
    const review = await db
      .collection<ReviewDocument>(REVIEWS_COLLECTION)
      .findOne({ _id: new ObjectId(id) }, { projection: { photo: 1 } });
    if (!review?.photo) return failure("Review photo not found.", 404);
    const body = new Uint8Array(review.photo.data.buffer);
    return new NextResponse(body, {
      headers: {
        "content-type": review.photo.contentType,
        "content-length": String(body.byteLength),
        "cache-control": "public, max-age=60",
      },
    });
  } catch {
    return internalError();
  }
}
