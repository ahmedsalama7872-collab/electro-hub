import nextEnv from "@next/env";
import { MongoClient } from "mongodb";
import { buildProductSearchText } from "./arabic.mjs";

nextEnv.loadEnvConfig(process.cwd());

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not configured.");
const databaseName = process.env.MONGODB_DB;
const client = new MongoClient(uri);

try {
  await client.connect();
  const db = databaseName ? client.db(databaseName) : client.db();
  const products = await db
    .collection("products")
    .find({}, { projection: { name: 1, brand: 1, category: 1 } })
    .toArray();

  if (products.length) {
    await db.collection("products").bulkWrite(
      products.map((product) => ({
        updateOne: {
          filter: { _id: product._id },
          update: {
            $set: {
              searchText: buildProductSearchText({
                name: product.name ?? "",
                brand: product.brand ?? "",
                category: product.category ?? "",
              }),
            },
          },
        },
      })),
    );
  }

  console.log(JSON.stringify({ products: products.length }, null, 2));
} finally {
  await client.close();
}
