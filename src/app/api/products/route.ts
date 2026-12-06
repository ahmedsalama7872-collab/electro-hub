import type { Sort } from "mongodb";
import { getDb } from "@/lib/db";
import type { ProductDocument } from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";
import { optionalUser } from "@/lib/auth";
import type { NextRequest } from "next/server";
import { z } from "zod";

const productSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase product slug."),
  name: z.string().trim().min(1).max(200), brand: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(100), description: z.string().trim().min(1).max(5000),
  price: z.number().int().positive(), old: z.number().int().positive().nullable(),
  rating: z.number().min(0).max(5), stock: z.number().int().min(0),
  stockStatus: z.string().trim().min(1).max(40), priceStatus: z.string().trim().min(1).max(40),
  tag: z.string().max(100), image: z.string().trim().url(), images: z.array(z.string().trim().url()).min(1),
  features: z.array(z.string().trim().min(1).max(500)),
});

export const productInputSchema = productSchema;

export async function POST(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    if (user.role !== "admin") return failure("Admin access required.", 403);
    const parsed = productSchema.safeParse(await request.json());
    if (!parsed.success) return failure(parsed.error.issues[0]?.message ?? "Invalid product.", 400);
    const { id, ...details } = parsed.data;
    const product: ProductDocument & { inStock: boolean } = {
      ...details, id, _id: id, inStock: details.stockStatus === "in_stock" && details.stock > 0,
    };
    const db = await getDb();
    const result = await db.collection<ProductDocument>("products").insertOne(product);
    if (!result.acknowledged) return internalError();
    const publicProduct = Object.fromEntries(
      Object.entries(product).filter(([key]) => key !== "_id" && key !== "inStock"),
    );
    return success({ product: publicProduct }, 1, 201);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000)
      return failure("A product with this slug already exists.", 409);
    return internalError();
  }
}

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
      filter.$text = { $search: keyword };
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
