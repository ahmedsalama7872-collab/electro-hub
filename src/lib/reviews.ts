import type { Db, ObjectId } from "mongodb";
import { z } from "zod";
import type { ReviewDocument } from "@/lib/models";

export const REVIEWS_COLLECTION = "reviews";
export const REVIEW_PRODUCT_USER_INDEX = "reviews_product_user_unique";
const REVIEW_PRODUCT_RECENT_INDEX = "reviews_product_recent";

export const MAX_COMMENT_LENGTH = 1000;
export const REVIEWS_PAGE_SIZE = 50;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const PHOTO_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const reviewInputSchema = z.object({
  rating: z
    .number()
    .int("Choose a whole rating from 1 to 5.")
    .min(1, "Choose a rating from 1 to 5.")
    .max(5, "Choose a rating from 1 to 5."),
  comment: z
    .string()
    .trim()
    .min(1, "Write a few words about the product.")
    .max(
      MAX_COMMENT_LENGTH,
      `Keep the comment under ${MAX_COMMENT_LENGTH} characters.`,
    ),
});

export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type ReviewSummary = { average: number; count: number };
export type PublicReview = {
  id: string;
  rating: number;
  comment: string;
  authorName: string;
  createdAt: Date;
  updatedAt: Date;
  mine: boolean;
  photoUrl: string | null;
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

let indexesReady = false;
let indexesPending: Promise<void> | null = null;

/**
 * Creates the reviews indexes once per process. The unique index on
 * (productId, userId) is what actually keeps one review per user per product:
 * two requests that race past the application check still end with a single
 * review. A failure is logged and retried on a later call instead of taking
 * down every request that only needed the database handle.
 */
export async function ensureReviewIndexes(db: Db): Promise<void> {
  if (indexesReady) return;
  if (!indexesPending) {
    const reviews = db.collection(REVIEWS_COLLECTION);
    indexesPending = Promise.all([
      reviews.createIndex(
        { productId: 1, userId: 1 },
        { name: REVIEW_PRODUCT_USER_INDEX, unique: true },
      ),
      reviews.createIndex(
        { productId: 1, createdAt: -1 },
        { name: REVIEW_PRODUCT_RECENT_INDEX },
      ),
    ])
      .then(() => {
        indexesReady = true;
      })
      .catch((error: unknown) => {
        console.error("[reviews] Could not create the review indexes.", error);
      })
      .finally(() => {
        indexesPending = null;
      });
  }
  await indexesPending;
}

export function publicReview(
  review: ReviewDocument,
  viewerId: ObjectId | null,
): PublicReview {
  return {
    id: review._id.toHexString(),
    rating: review.rating,
    comment: review.comment,
    authorName: review.authorName,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    mine: viewerId !== null && review.userId.equals(viewerId),
    photoUrl: review.photo
      ? `/api/reviews/${review._id.toHexString()}/photo`
      : null,
  };
}

/** The newest reviews first, capped so the payload stays small. */
export async function listReviews(
  db: Db,
  productId: string,
  viewerId: ObjectId | null,
): Promise<PublicReview[]> {
  const reviews = await db
    .collection<ReviewDocument>(REVIEWS_COLLECTION)
    .find({ productId }, { projection: { "photo.data": 0 } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(REVIEWS_PAGE_SIZE)
    .toArray();
  return reviews.map((review) => publicReview(review, viewerId));
}

export async function reviewSummariesFor(
  db: Db,
  productIds: string[],
): Promise<Map<string, ReviewSummary>> {
  const summaries = new Map<string, ReviewSummary>();
  if (!productIds.length) return summaries;
  const rows = await db
    .collection<ReviewDocument>(REVIEWS_COLLECTION)
    .aggregate<{ _id: string; average: number; count: number }>([
      { $match: { productId: { $in: productIds } } },
      {
        $group: {
          _id: "$productId",
          average: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();
  for (const row of rows) {
    summaries.set(row._id, { average: round1(row.average), count: row.count });
  }
  return summaries;
}

export async function reviewSummary(
  db: Db,
  productId: string,
): Promise<ReviewSummary> {
  const summaries = await reviewSummariesFor(db, [productId]);
  return summaries.get(productId) ?? { average: 0, count: 0 };
}

/**
 * Replaces a product's static rating with its review average once the product
 * has reviews, and reports how many reviews back that number. A product with no
 * reviews keeps the rating it already shows.
 */
export async function withReviewRatings<T extends { id: string; rating: number }>(
  db: Db,
  products: T[],
): Promise<Array<T & { reviewCount: number }>> {
  const summaries = await reviewSummariesFor(
    db,
    products.map((product) => product.id),
  );
  return products.map((product) => {
    const summary = summaries.get(product.id);
    return summary
      ? { ...product, rating: summary.average, reviewCount: summary.count }
      : { ...product, reviewCount: 0 };
  });
}
