import type { Sort } from "mongodb";
import { getDb } from "@/lib/db";
import type { ProductDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

const sortOptions: Record<string, Sort> = {
  featured: { rating: -1, price: 1 },
  "price-low": { price: 1 },
  "price-high": { price: -1 },
  rating: { rating: -1 },
  newest: { _id: -1 },
};

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const pageValue = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
    const limitValue = Number.parseInt(
      url.searchParams.get("limit") ?? "24",
      10,
    );
    const currentPage = Number.isFinite(pageValue) ? Math.max(1, pageValue) : 1;
    const limit = Number.isFinite(limitValue)
      ? Math.min(100, Math.max(1, limitValue))
      : 24;
    const keyword = url.searchParams.get("keyword")?.trim();
    const category = url.searchParams.get("category")?.trim();
    const brand = url.searchParams.get("brand")?.trim();
    const sortKey = url.searchParams.get("sort") ?? "featured";
    const filter: Record<string, unknown> = {};

    if (keyword) {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const expression = new RegExp(escaped, "i");
      filter.$or = [
        { name: expression },
        { brand: expression },
        { description: expression },
      ];
    }
    if (category) filter.category = category;
    if (brand) filter.brand = brand;

    const db = await getDb();
    const collection = db.collection<ProductDocument>("products");
    const total = await collection.countDocuments(filter);
    const items = await collection
      .find(filter, { projection: { _id: 0 } })
      .sort(sortOptions[sortKey] ?? sortOptions.featured)
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .toArray();
    return success(
      {
        items,
        metadata: {
          currentPage,
          numberOfPages: Math.ceil(total / limit),
          limit,
          total,
        },
      },
      items.length,
    );
  } catch {
    return internalError();
  }
}
