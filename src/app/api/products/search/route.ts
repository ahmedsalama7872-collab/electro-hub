import type { Filter } from "mongodb";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { failure, internalError } from "@/lib/api-response";
import { getDb } from "@/lib/db";
import type { ProductDocument } from "@/lib/models";

const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;
const MAX_TOKENS = 8;

/**
 * Lean product lookup for the chat bot.
 *
 * GET /api/products/search?q=iphone&limit=5&category=Phones%20%26%20Accessories
 *
 * Every word in `q` has to appear somewhere in the name, brand, category or
 * description, so "iphone 16 pro" narrows instead of widening. The reply is
 * deliberately tiny: no id, image, description or rating, because the whole
 * response is pasted into a language model prompt.
 *
 * count is the number of rows in items, not the number of matches in the
 * catalogue.
 */
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const query = (url.searchParams.get("q") ?? "").trim();
    if (!query) return failure("q is required.", 400);

    const requestedLimit = Number.parseInt(url.searchParams.get("limit") ?? "", 10);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(MAX_LIMIT, Math.max(1, requestedLimit))
      : DEFAULT_LIMIT;
    const category = (url.searchParams.get("category") ?? "").trim();

    const conditions: Filter<ProductDocument>[] = query
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, MAX_TOKENS)
      .map((token) => {
        const pattern = { $regex: escapeRegExp(token), $options: "i" };
        return {
          $or: [
            { name: pattern },
            { brand: pattern },
            { category: pattern },
            { description: pattern },
          ],
        };
      });
    if (category) {
      conditions.push({
        category: { $regex: `^${escapeRegExp(category)}$`, $options: "i" },
      });
    }

    const db = await getDb();
    const rows = await db
      .collection<ProductDocument>("products")
      .find({ $and: conditions }, {
        projection: { _id: 0, name: 1, brand: 1, category: 1, price: 1, stock: 1 },
      })
      .sort({ rating: -1, price: 1 })
      .limit(limit)
      .toArray();

    const items = rows.map((row) => ({
      name: row.name,
      brand: row.brand,
      category: row.category,
      price: row.price,
      stock: row.stock,
    }));

    return NextResponse.json({ query, count: items.length, items });
  } catch {
    return internalError();
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
