// Shared Arabic normalization for the plain-Node scripts. src/lib/product-search.ts
// holds the TypeScript copy used by the app; keep the two in sync.

export function normalizeArabic(value) {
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

export function buildProductSearchText({ name, brand, category }) {
  return normalizeArabic(`${name} ${brand} ${category}`);
}
