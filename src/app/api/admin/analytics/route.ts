import { ObjectId, type Document } from "mongodb";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { failure, internalError, success } from "@/lib/api-response";
import { getDb } from "@/lib/db";
import type { EventDocument } from "@/lib/models";

type CountItem = { productId: string; name: string; count: number };
type CategoryItem = { category: string; count: number };
type SearchItem = { term: string; count: number };
type UserSummary = {
  userId: ObjectId;
  name: string;
  email: string;
  totalEvents: number;
  views: number;
  cartAdds: number;
  purchases: number;
  revenue: number;
  lastActiveAt: Date;
};
type RankedItems<T> = { _id: ObjectId; items: T[] };
type AnalyticsFacet = {
  summary: UserSummary[];
  topProducts: RankedItems<CountItem>[];
  topCategories: RankedItems<CategoryItem>[];
  topSearchTerms: RankedItems<SearchItem>[];
};

function groupTopItems(groupBy: Document, item: Document): Document[] {
  return [
    { $group: { _id: groupBy, count: { $sum: 1 } } },
    { $sort: { count: -1, "_id.name": 1, "_id.category": 1, "_id.term": 1 } },
    {
      $group: {
        _id: "$_id.userId",
        items: { $push: item },
      },
    },
    { $project: { items: { $slice: ["$items", 5] } } },
  ];
}

function byUser(items: Array<RankedItems<CountItem | CategoryItem | SearchItem>>) {
  return new Map(items.map((entry) => [entry._id.toHexString(), entry.items]));
}

export async function GET(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    if (user.role !== "admin") return failure("Admin access required.", 403);

    const db = await getDb();
    const productInteractionStages: Document[] = [
      { $match: { productId: { $type: "string" } } },
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
    ];
    const facets: Document = {
      summary: [
        {
          $group: {
            _id: "$userId",
            name: { $first: "$user.name" },
            email: { $first: "$user.email" },
            totalEvents: { $sum: 1 },
            views: { $sum: { $cond: [{ $eq: ["$type", "view"] }, 1, 0] } },
            cartAdds: { $sum: { $cond: [{ $eq: ["$type", "cart"] }, 1, 0] } },
            purchases: { $sum: { $cond: [{ $eq: ["$type", "purchase"] }, 1, 0] } },
            lastActiveAt: { $max: "$ts" },
          },
        },
        {
          $lookup: {
            from: "orders",
            let: { userId: "$_id" },
            pipeline: [
              { $match: { $expr: { $eq: ["$userId", "$$userId"] } } },
              { $group: { _id: null, revenue: { $sum: "$total" } } },
            ],
            as: "orders",
          },
        },
        { $set: { revenue: { $ifNull: [{ $first: "$orders.revenue" }, 0] } } },
        {
          $project: {
            _id: 0,
            userId: "$_id",
            name: 1,
            email: 1,
            totalEvents: 1,
            views: 1,
            cartAdds: 1,
            purchases: 1,
            revenue: 1,
            lastActiveAt: 1,
          },
        },
        { $sort: { lastActiveAt: -1 } },
        { $limit: 100 },
      ],
      topProducts: [
        ...productInteractionStages,
        ...groupTopItems(
          { userId: "$userId", productId: "$productId", name: "$product.name" },
          {
            productId: "$_id.productId",
            name: "$_id.name",
            count: "$count",
          },
        ),
      ],
      topCategories: [
        ...productInteractionStages,
        ...groupTopItems(
          { userId: "$userId", category: "$product.category" },
          { category: "$_id.category", count: "$count" },
        ),
      ],
      topSearchTerms: [
        { $match: { type: "search", term: { $type: "string", $ne: "" } } },
        ...groupTopItems(
          { userId: "$userId", term: "$term" },
          { term: "$_id.term", count: "$count" },
        ),
      ],
    };
    const pipeline: Document[] = [
      { $match: { userId: { $type: "objectId" } } },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      { $facet: facets },
    ];
    const aggregated = await db
      .collection<EventDocument>("events")
      .aggregate<AnalyticsFacet>(pipeline)
      .next();
    const facet = aggregated ?? {
      summary: [],
      topProducts: [],
      topCategories: [],
      topSearchTerms: [],
    };
    const productsByUser = byUser(facet.topProducts);
    const categoriesByUser = byUser(facet.topCategories);
    const termsByUser = byUser(facet.topSearchTerms);
    const data = facet.summary.map((entry) => {
      const userId = entry.userId.toHexString();
      return {
        ...entry,
        userId,
        topProducts: productsByUser.get(userId) ?? [],
        topCategories: categoriesByUser.get(userId) ?? [],
        topSearchTerms: termsByUser.get(userId) ?? [],
      };
    });
    return success(data, data.length);
  } catch {
    return internalError();
  }
}
