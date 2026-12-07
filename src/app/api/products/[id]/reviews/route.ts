import { ObjectId } from "mongodb";
import type { NextRequest } from "next/server";
import { failure, internalError, success } from "@/lib/api-response";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ProductDocument, ReviewDocument } from "@/lib/models";
import {
  REVIEWS_COLLECTION,
  ensureReviewIndexes,
  listReviews,
  publicReview,
  reviewInputSchema,
  reviewSummary,
} from "@/lib/reviews";

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]/reviews">,
) {
  try {
    const { id } = await context.params;
    const db = await getDb();
    const product = await db
      .collection<ProductDocument>("products")
      .findOne({ _id: id }, { projection: { _id: 1 } });
    if (!product) return failure("Product not found.", 404);
    const viewer = await optionalUser(request);
    const [summary, reviews] = await Promise.all([
      reviewSummary(db, id),
      listReviews(db, id, viewer?._id ?? null),
    ]);
    return success({ summary, reviews }, reviews.length);
  } catch {
    return internalError();
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]/reviews">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const parsed = reviewInputSchema.safeParse(body);
    if (!parsed.success)
      return failure(parsed.error.issues[0]?.message ?? "Invalid review.", 400);
    const db = await getDb();
    const product = await db
      .collection<ProductDocument>("products")
      .findOne({ _id: id }, { projection: { _id: 1 } });
    if (!product) return failure("Product not found.", 404);
    await ensureReviewIndexes(db);
    const now = new Date();
    const review: ReviewDocument = {
      _id: new ObjectId(),
      productId: id,
      userId: user._id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      authorName: user.name,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await db.collection<ReviewDocument>(REVIEWS_COLLECTION).insertOne(review);
    } catch (error) {
      if (isDuplicateKey(error))
        return failure("You have already reviewed this product.", 409);
      throw error;
    }
    return success({ review: publicReview(review, user._id) }, 1, 201);
  } catch {
    return internalError();
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]/reviews">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { id } = await context.params;
    const body: unknown = await request.json().catch(() => null);
    const parsed = reviewInputSchema.safeParse(body);
    if (!parsed.success)
      return failure(parsed.error.issues[0]?.message ?? "Invalid review.", 400);
    const db = await getDb();
    const updated = await db
      .collection<ReviewDocument>(REVIEWS_COLLECTION)
      .findOneAndUpdate(
        { productId: id, userId: user._id },
        {
          $set: {
            rating: parsed.data.rating,
            comment: parsed.data.comment,
            authorName: user.name,
            updatedAt: new Date(),
          },
        },
        { returnDocument: "after" },
      );
    if (!updated)
      return failure("You have not reviewed this product yet.", 404);
    return success({ review: publicReview(updated, user._id) }, 1);
  } catch {
    return internalError();
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<"/api/products/[id]/reviews">,
) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const { id } = await context.params;
    const db = await getDb();
    const result = await db
      .collection<ReviewDocument>(REVIEWS_COLLECTION)
      .deleteOne({ productId: id, userId: user._id });
    if (!result.deletedCount)
      return failure("You have not reviewed this product yet.", 404);
    return success({ deleted: true }, 1);
  } catch {
    return internalError();
  }
}
