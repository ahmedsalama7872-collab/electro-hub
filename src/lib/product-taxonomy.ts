import type { Db } from "mongodb";

type TaxonomyField = "category" | "brand";
type TaxonomyDocument = { _id: string; name: string; count: number };

async function recount(
  db: Db,
  collectionName: "categories" | "brands",
  field: TaxonomyField,
): Promise<void> {
  const counts = await db
    .collection("products")
    .aggregate<{ _id: string; count: number }>([
      { $match: { [field]: { $type: "string" } } },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    ])
    .toArray();

  const collection = db.collection<TaxonomyDocument>(collectionName);

  if (counts.length) {
    await collection.bulkWrite(
      counts.map((entry) => ({
        updateOne: {
          filter: { _id: entry._id },
          update: { $set: { name: entry._id, count: entry.count } },
          upsert: true,
        },
      })),
    );
  }

  await collection.deleteMany({
    _id: { $nin: counts.map((entry) => entry._id) },
  });
}

/** Rebuilds the category and brand counts from the products collection. */
export async function recountTaxonomy(db: Db): Promise<void> {
  await recount(db, "categories", "category");
  await recount(db, "brands", "brand");
}
