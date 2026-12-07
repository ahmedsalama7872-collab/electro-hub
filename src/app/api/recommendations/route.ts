import { ObjectId, type Document } from "mongodb";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { CartDocument, EventDocument, ProductDocument } from "@/lib/models";
import { internalError, success } from "@/lib/api-response";

type Preference = { _id: string; score: number };
type WeightedPreference = Preference & { kind: "category" | "brand" };
type SignalData = {
  eventCount: Array<{ count: number }>;
  purchased: Array<{ productIds: string[] }>;
  preferences: WeightedPreference[];
};
type RecommendationRecord = {
  productId: string;
  name: string;
  image: string;
  price: number;
  category: string;
  brand: string;
  reason: string;
};

const inStock = {
  $or: [
    { inStock: true },
    { stockStatus: "in_stock", stock: { $gt: 0 } },
  ],
};

function weightedPreferenceStages(): Document[] {
  return [
    {
      $lookup: {
        from: "products",
        let: { productId: "$productId", term: "$term", eventType: "$type" },
        pipeline: [
          {
            $match: {
              $expr: {
                $or: [
                  {
                    $and: [
                      { $ne: ["$$eventType", "search"] },
                      { $eq: ["$_id", "$$productId"] },
                    ],
                  },
                  {
                    $and: [
                      { $eq: ["$$eventType", "search"] },
                      {
                        $gt: [
                          { $strLenCP: { $ifNull: ["$$term", ""] } },
                          0,
                        ],
                      },
                      {
                        $gte: [
                          {
                            $indexOfCP: [
                              {
                                $toLower: {
                                  $concat: ["$name", " ", "$brand", " ", "$category"],
                                },
                              },
                              { $toLower: "$$term" },
                            ],
                          },
                          0,
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          },
          { $project: { category: 1, brand: 1 } },
        ],
        as: "matchedProducts",
      },
    },
    { $unwind: "$matchedProducts" },
    {
      $set: {
        weight: {
          $switch: {
            branches: [
              { case: { $eq: ["$type", "purchase"] }, then: 5 },
              { case: { $eq: ["$type", "cart"] }, then: 3 },
              { case: { $eq: ["$type", "search"] }, then: 2 },
              { case: { $eq: ["$type", "view"] }, then: 1 },
            ],
            default: 0,
          },
        },
      },
    },
    {
      $project: {
        signals: [
          {
            kind: "category",
            key: "$matchedProducts.category",
            score: "$weight",
          },
          {
            kind: "brand",
            key: "$matchedProducts.brand",
            score: "$weight",
          },
        ],
      },
    },
    { $unwind: "$signals" },
    {
      $group: {
        _id: { kind: "$signals.kind", key: "$signals.key" },
        score: { $sum: "$signals.score" },
      },
    },
    {
      $project: {
        _id: "$_id.key",
        kind: "$_id.kind",
        score: 1,
      },
    },
  ];
}

async function readUserSignals(userId: ObjectId): Promise<SignalData> {
  const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const pipeline: Document[] = [
    { $match: { userId } },
    {
      $facet: {
        eventCount: [{ $match: { ts: { $gte: since } } }, { $count: "count" }],
        purchased: [
          { $match: { type: "purchase", productId: { $type: "string" } } },
          { $group: { _id: null, productIds: { $addToSet: "$productId" } } },
        ],
        preferences: [
          { $match: { ts: { $gte: since } } },
          ...weightedPreferenceStages(),
        ],
      },
    },
  ];
  const result = await getDb()
    .then((db) =>
      db.collection<EventDocument>("events").aggregate<SignalData>(pipeline).next(),
    );
  return (
    result ?? { eventCount: [], purchased: [], preferences: [] }
  );
}

function scoreExpression(field: string, preferences: Preference[]): Document {
  return {
    $switch: {
      branches: preferences.map((preference) => ({
        case: { $eq: [`$${field}`, preference._id] },
        then: preference.score,
      })),
      default: 0,
    },
  };
}

function resultProjection(): Document {
  return {
    $project: {
      _id: 0,
      productId: "$_id",
      name: 1,
      image: 1,
      price: 1,
      category: 1,
      brand: 1,
      reason: 1,
    },
  };
}

async function getColdStartProducts(
  limit: number,
  excludedIds: string[] = [],
): Promise<RecommendationRecord[]> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const pipeline: Document[] = [
    { $match: { ...inStock, _id: { $nin: excludedIds } } },
    {
      $lookup: {
        from: "events",
        let: { productId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$productId", "$$productId"] },
                  { $gte: ["$ts", since] },
                  { $in: ["$type", ["view", "purchase"]] },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              views: { $sum: { $cond: [{ $eq: ["$type", "view"] }, 1, 0] } },
              purchases: {
                $sum: { $cond: [{ $eq: ["$type", "purchase"] }, 1, 0] },
              },
            },
          },
        ],
        as: "recentPopularity",
      },
    },
    {
      $set: {
        recentViews: { $ifNull: [{ $first: "$recentPopularity.views" }, 0] },
        recentPurchases: {
          $ifNull: [{ $first: "$recentPopularity.purchases" }, 0],
        },
        reason: "Trending now",
      },
    },
    {
      $set: {
        popularity: { $add: ["$recentViews", { $multiply: ["$recentPurchases", 5] }] },
      },
    },
    { $sort: { popularity: -1, _id: -1 } },
    { $limit: limit },
    resultProjection(),
  ];
  const db = await getDb();
  const popular = await db
    .collection<ProductDocument>("products")
    .aggregate<RecommendationRecord>(pipeline)
    .toArray();
  if (popular.length) return popular;

  const newestPipeline: Document[] = [
    { $match: { ...inStock, _id: { $nin: excludedIds } } },
    { $set: { reason: "Trending now" } },
    { $sort: { _id: -1 } },
    { $limit: limit },
    resultProjection(),
  ];
  return db
    .collection<ProductDocument>("products")
    .aggregate<RecommendationRecord>(newestPipeline)
    .toArray();
}

async function getPersonalizedProducts(
  limit: number,
  categoryPreferences: Preference[],
  brandPreferences: Preference[],
  excludedIds: string[],
): Promise<RecommendationRecord[]> {
  const pipeline: Document[] = [
    {
      $match: {
        ...inStock,
        _id: { $nin: excludedIds },
      },
    },
    {
      $lookup: {
        from: "events",
        let: { productId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$productId", "$$productId"] },
                  { $eq: ["$type", "view"] },
                ],
              },
            },
          },
          { $count: "views" },
        ],
        as: "globalViews",
      },
    },
    {
      $set: {
        categoryScore: scoreExpression("category", categoryPreferences),
        brandScore: scoreExpression("brand", brandPreferences),
        popularityScore: {
          $multiply: [
            { $ifNull: [{ $first: "$globalViews.views" }, 0] },
            0.1,
          ],
        },
      },
    },
    {
      $set: {
        score: {
          $add: [
            { $multiply: ["$categoryScore", 3] },
            "$brandScore",
            "$popularityScore",
          ],
        },
      },
    },
    {
      $set: {
        reason: {
          $switch: {
            branches: [
              {
                case: {
                  $and: [
                    { $gt: [{ $multiply: ["$categoryScore", 3] }, 0] },
                    {
                      $gte: [
                        { $multiply: ["$categoryScore", 3] },
                        "$brandScore",
                      ],
                    },
                    {
                      $gte: [
                        { $multiply: ["$categoryScore", 3] },
                        "$popularityScore",
                      ],
                    },
                  ],
                },
                then: { $concat: ["Because you have been browsing ", "$category"] },
              },
              {
                case: {
                  $and: [
                    { $gt: ["$brandScore", 0] },
                    { $gte: ["$brandScore", "$popularityScore"] },
                  ],
                },
                then: { $concat: ["Because you like ", "$brand"] },
              },
            ],
            default: "Because it is in high demand",
          },
        },
      },
    },
    { $sort: { score: -1, rating: -1, _id: -1 } },
    { $limit: limit },
    resultProjection(),
  ];
  const db = await getDb();
  return db
    .collection<ProductDocument>("products")
    .aggregate<RecommendationRecord>(pipeline)
    .toArray();
}

export async function GET(request: NextRequest) {
  try {
    const rawLimit = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "8", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(20, Math.max(1, rawLimit)) : 8;
    const user = await optionalUser(request);
    if (!user) {
      const items = await getColdStartProducts(limit);
      return success({ items }, items.length);
    }

    const [signals, db] = await Promise.all([readUserSignals(user._id), getDb()]);
    const eventCount = signals.eventCount[0]?.count ?? 0;
    const cart = await db
      .collection<CartDocument>("carts")
      .findOne({ userId: user._id }, { projection: { items: 1 } });
    const cartIds = cart?.items.map((item) => item.productId) ?? [];
    const purchasedIds = signals.purchased[0]?.productIds ?? [];
    const excludedIds = [...new Set([...cartIds, ...purchasedIds])];

    if (eventCount < 3) {
      const items = await getColdStartProducts(limit, excludedIds);
      return success({ items }, items.length);
    }

    const categoryPreferences = signals.preferences.filter(
      (preference) => preference.kind === "category",
    );
    const brandPreferences = signals.preferences.filter(
      (preference) => preference.kind === "brand",
    );
    const items = await getPersonalizedProducts(
      limit,
      categoryPreferences,
      brandPreferences,
      excludedIds,
    );
    return success({ items }, items.length);
  } catch {
    return internalError();
  }
}
