import type { Db } from "mongodb";

export const PRODUCT_TEXT_INDEX_NAME = "products_name_brand_category_text";

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;

/**
 * Normalizes Arabic text so literal (language: "none") text search matches
 * spelling variants: alef forms, alef maqsura, taa marbuta, tashkeel, tatweel.
 * Latin text is lowercased for the same reason.
 */
export function normalizeArabic(value: string): string {
  return value
    .replace(TASHKEEL, "")
    .replace(TATWEEL, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** The text stored on every product document for the searchText index. */
export function buildProductSearchText(fields: {
  name: string;
  brand: string;
  category: string;
}): string {
  return normalizeArabic(`${fields.name} ${fields.brand} ${fields.category}`);
}

let textIndexReady = false;
let textIndexPending: Promise<void> | null = null;

/**
 * Creates the products text index once per process, so a fresh database never
 * fails on a keyword search. A failure is logged and retried on a later call
 * instead of taking down every request that only needed the database handle.
 */
export async function ensureProductTextIndex(db: Db): Promise<void> {
  if (textIndexReady) return;
  if (!textIndexPending) {
    textIndexPending = db
      .collection("products")
      .createIndex(
        { searchText: "text" },
        { name: PRODUCT_TEXT_INDEX_NAME, default_language: "none" },
      )
      .then(() => {
        textIndexReady = true;
      })
      .catch((error: unknown) => {
        console.error("[products] Could not create the product text index.", error);
      })
      .finally(() => {
        textIndexPending = null;
      });
  }
  await textIndexPending;
}
