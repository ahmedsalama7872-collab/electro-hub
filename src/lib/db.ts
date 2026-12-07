import { Db, MongoClient } from "mongodb";
import { ensureProductTextIndex } from "@/lib/product-search";
import { ensureReviewIndexes } from "@/lib/reviews";

const globalMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");
  if (!globalMongo.mongoClientPromise) {
    globalMongo.mongoClientPromise = new MongoClient(uri).connect();
  }
  return globalMongo.mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  const db = process.env.MONGODB_DB
    ? client.db(process.env.MONGODB_DB)
    : client.db();
  await Promise.all([ensureProductTextIndex(db), ensureReviewIndexes(db)]);
  return db;
}
