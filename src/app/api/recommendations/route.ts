import { ObjectId, type Document } from "mongodb";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guestIdFromRequest } from "@/lib/guest";
import type {
  CartDocument,
  EventDocument,
  ProductDocument,
  WishlistDocument,
} from "@/lib/models";
import { internalError, success } from "@/lib/api-response";

type Preference = { _id: string; score: number };
/** Whose behaviour to read: a signed-in user, or a signed-out visitor's browser. */
type SignalScope = { userId: ObjectId } | { guestId: string };
type WeightedPreference = Preference & { kind: "category" | "brand" };
type SignalData = {
  eventCount: Array<{ count: number }>;
  strongSignals: Array<{ count: number }>;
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
    // One signal per distinct action, so ten views of the same product, or the
    // same search term typed twice, cannot outvote an explicit save.
    {
      $group: {
        _id: {
          type: "$type",
          productId: { $ifNull: ["$productId", null] },
          term: { $ifNull: ["$term", null] },
          action: { $ifNull: ["$action", "add"] },
        },
        productIds: { $first: { $ifNull: ["$productIds", []] } },
      },
    },
    {
      $project: {
        _id: 0,
        type: "$_id.type",
        productId: "$_id.productId",
        term: "$_id.term",
        action: "$_id.action",
        productIds: 1,
      },
    },
    {
      $lookup: {
        from: "products",
        let: {
          productId: "$productId",
          term: "$term",
          eventType: "$type",
          resultIds: "$productIds",
        },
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
                        $or: [
                          // The product the search returned first, which works
                          // for any language or phrasing.
                          {
                            $eq: [
                              "$_id",
                              {
                                $ifNull: [
                                  { $arrayElemAt: ["$$resultIds", 0] },
                                  "",
                                ],
                              },
                            ],
                          },
                          // Fallback for searches recorded without results.
                          {
                            $and: [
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
                                          $concat: [
                                            "$name",
                                            " ",
                                            "$brand",
                                            " ",
                                            "$category",
                                          ],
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
              {
                case: {
                  $and: [
                    { $eq: ["$type", "wishlist"] },
                    { $eq: ["$action", "remove"] },
                  ],
                },
                then: -5,
              },
              { case: { $eq: ["$type", "view"] }, then: 1 },
              // A save, a cart add, a purchase and a search are all deliberate
              // statements of interest, so they count the same.
              {
                case: {
                  $in: ["$type", ["purchase", "wishlist", "cart", "search"]],
                },
                then: 5,
              },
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

async function readSignals(scope: SignalScope): Promise<SignalData> {
  const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const pipeline: Document[] = [
    { $match: { ...scope } },
    {
      $facet: {
        eventCount: [{ $match: { ts: { $gte: since } } }, { $count: "count" }],
        // Saves, cart adds, purchases and searches are deliberate, so one of
        // them is enough to personalise; a single view is not.
        strongSignals: [
          {
            $match: {
              ts: { $gte: since },
              $or: [
                { type: { $in: ["cart", "purchase", "search"] } },
                { type: "wishlist", action: { $ne: "remove" } },
              ],
            },
          },
          { $count: "count" },
        ],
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
    result ?? {
      eventCount: [],
      strongSignals: [],
      purchased: [],
      preferences: [],
    }
  );
}

function scoreExpression(field: string, preferences: Preference[]): Document {
  if (!preferences.length) return { $literal: 0 };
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

/**
 * Keeps the list varied: at most a third of the slots from one category, with
 * the highest-scoring leftovers filling any gaps. One favourite phone should
 * bring phones to the top, not fill every slot with them.
 */
function diversify(
  ranked: RecommendationRecord[],
  limit: number,
): RecommendationRecord[] {
  const perCategory = Math.max(1, Math.ceil(limit / 3));
  const used = new Map<string, number>();
  const picked: RecommendationRecord[] = [];
  const leftovers: RecommendationRecord[] = [];
  for (const item of ranked) {
    if (picked.length === limit) break;
    const taken = used.get(item.category) ?? 0;
    if (taken < perCategory) {
      picked.push(item);
      used.set(item.category, taken + 1);
    } else {
      leftovers.push(item);
    }
  }
  for (const item of leftovers) {
    if (picked.length === limit) break;
    picked.push(item);
  }
  return picked;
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
    { $limit: Math.max(limit * 12, 100) },
    resultProjection(),
  ];
  const db = await getDb();
  const popular = await db
    .collection<ProductDocument>("products")
    .aggregate<RecommendationRecord>(pipeline)
    .toArray();
  if (popular.length) return diversify(popular, limit);

  const newestPipeline: Document[] = [
    { $match: { ...inStock, _id: { $nin: excludedIds } } },
    { $set: { reason: "Trending now" } },
    { $sort: { _id: -1 } },
    { $limit: Math.max(limit * 12, 100) },
    resultProjection(),
  ];
  const newest = await db
    .collection<ProductDocument>("products")
    .aggregate<RecommendationRecord>(newestPipeline)
    .toArray();
  return diversify(newest, limit);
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
                then: { $concat: ["Because you like ", "$category"] },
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
    { $limit: Math.max(limit * 12, 100) },
    resultProjection(),
  ];
  const db = await getDb();
  const ranked = await db
    .collection<ProductDocument>("products")
    .aggregate<RecommendationRecord>(pipeline)
    .toArray();
  return diversify(ranked, limit);
}

export async function GET(request: NextRequest) {
  try {
    const rawLimit = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "8", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(20, Math.max(1, rawLimit)) : 8;
    const user = await optionalUser(request);
    // A signed-out visitor has no account but still has an anonymous id from
    // the browser, so what they searched and viewed can shape the list.
    const guestId = user ? null : guestIdFromRequest(request);
    const scope: SignalScope | null = user
      ? { userId: user._id }
      : guestId
        ? { guestId }
        : null;
    const db = await getDb();
    if (!scope) {
      const items = await getColdStartProducts(limit);
      return success({ items }, items.length);
    }

    const signals = await readSignals(scope);
    const eventCount = signals.eventCount[0]?.count ?? 0;
    const strongSignals = signals.strongSignals[0]?.count ?? 0;
    let excludedIds: string[] = [];
    if (user) {
      const [cart, wishlist] = await Promise.all([
        db
          .collection<CartDocument>("carts")
          .findOne({ userId: user._id }, { projection: { items: 1 } }),
        db
          .collection<WishlistDocument>("wishlists")
          .findOne({ userId: user._id }, { projection: { items: 1 } }),
      ]);
      const cartIds = cart?.items.map((item) => item.productId) ?? [];
      const wishlistIds = wishlist?.items ?? [];
      const purchasedIds = signals.purchased[0]?.productIds ?? [];
      excludedIds = [...new Set([...cartIds, ...wishlistIds, ...purchasedIds])];
    }

    const categoryPreferences = signals.preferences.filter(
      (preference) => preference.kind === "category",
    );
    const brandPreferences = signals.preferences.filter(
      (preference) => preference.kind === "brand",
    );

    // Nothing to go on, or only single views so far: show what is popular.
    if (
      !signals.preferences.length ||
      (eventCount < 3 && strongSignals === 0)
    ) {
      const items = await getColdStartProducts(limit, excludedIds);
      return success({ items }, items.length);
    }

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
