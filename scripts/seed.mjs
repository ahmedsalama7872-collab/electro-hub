import nextEnv from "@next/env";
import { MongoClient } from "mongodb";
import { readFile } from "node:fs/promises";

nextEnv.loadEnvConfig(process.cwd());

export async function createProductTextIndex(db) {
  return db.collection("products").createIndex(
    { searchText: "text" },
    { name: "products_name_brand_category_text", default_language: "none" },
  );
}

// Mirrors normalizeArabic in src/lib/product-search.ts. This script runs as
// plain Node, so it cannot import the TypeScript module; keep the two in sync.
function normalizeArabic(value) {
  return value
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/\u0640/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not configured.");
const databaseName = process.env.MONGODB_DB;
const productsPath = new URL("../src/data/products.json", import.meta.url);
const products = JSON.parse(await readFile(productsPath, "utf8"));
const client = new MongoClient(uri);

try {
  await client.connect();
  const db = databaseName ? client.db(databaseName) : client.db();
  await db.dropDatabase();

  const categories = new Map();
  const brands = new Map();
  for (const product of products) {
    categories.set(product.category, (categories.get(product.category) ?? 0) + 1);
    brands.set(product.brand, (brands.get(product.brand) ?? 0) + 1);
  }

  await db.collection("products").insertMany(
    products.map((product) => ({
      ...product,
      inStock: product.stockStatus === "in_stock" && product.stock > 0,
      _id: product.id,
      searchText: normalizeArabic(
        `${product.name} ${product.brand} ${product.category}`,
      ),
    })),
  );
  await createProductTextIndex(db);
  await db.collection("categories").insertMany(
    [...categories].map(([name, count]) => ({ _id: name, name, count })),
  );
  await db.collection("brands").insertMany(
    [...brands].map(([name, count]) => ({ _id: name, name, count })),
  );

  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("carts").createIndex({ userId: 1 }, { unique: true });
  await db
    .collection("wishlists")
    .createIndex({ userId: 1 }, { unique: true });
  await db.collection("orders").createIndex({ userId: 1, createdAt: -1 });
  await db.collection("events").createIndex({ ts: -1 });
  await db.collection("events").createIndex({ userId: 1, type: 1, ts: -1 });
  await db.collection("events").createIndex({ productId: 1 });
  await db.collection("products").createIndex({ category: 1, inStock: 1 });

  console.log(
    JSON.stringify(
      {
        products: products.length,
        categories: categories.size,
        brands: brands.size,
        users: 0,
        carts: 0,
        wishlists: 0,
        orders: 0,
        events: 0,
      },
      null,
      2,
    ),
  );
} finally {
  await client.close();
}
