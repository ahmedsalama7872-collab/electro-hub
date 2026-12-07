import type { Filter } from "mongodb";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { failure, internalError } from "@/lib/api-response";
import { getDb } from "@/lib/db";
import type { ProductDocument } from "@/lib/models";

const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;
const MAX_TOKENS = 8;
/** How many catalogue rows are pulled in to be ranked before the top `limit` are returned. */
const CANDIDATE_LIMIT = 200;

/**
 * Lean product lookup for the chat bot.
 *
 * GET /api/products/search?q=سماعات&limit=5
 *
 * The catalogue is English, the customer is not, so the query is normalised and
 * Arabic terms are translated before matching. Any word may match (name, brand,
 * category or description), and the rows that matched the most different words
 * come first, with name hits ahead of description hits.
 *
 * The reply is deliberately tiny: no id, image, description or rating, because
 * the whole response is pasted into a language model prompt.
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

    const tokens = searchTokens(query);
    if (!tokens.length) return NextResponse.json({ query, count: 0, items: [] });

    const conditions: Filter<ProductDocument>[] = [
      {
        $or: tokens.flatMap((token) =>
          SEARCHABLE_FIELDS.map((field) => ({
            [field]: { $regex: escapeRegExp(token), $options: "i" },
          })),
        ),
      },
    ];
    if (category) {
      conditions.push({
        category: { $regex: `^${escapeRegExp(category)}$`, $options: "i" },
      });
    }

    const db = await getDb();
    const rows = await db
      .collection<ProductDocument>("products")
      .find({ $and: conditions }, {
        projection: {
          _id: 0,
          name: 1,
          brand: 1,
          category: 1,
          description: 1,
          price: 1,
          stock: 1,
        },
      })
      .sort({ rating: -1, price: 1, _id: 1 })
      .limit(CANDIDATE_LIMIT)
      .toArray();

    const ranked = rows
      .map((row, position) => {
        const name = normalizeText(row.name ?? "");
        const haystack = normalizeText(
          [row.name, row.brand, row.category, row.description].join(" "),
        );
        let matched = 0;
        let inName = 0;
        for (const token of tokens) {
          const forms = singularForms(token);
          if (forms.some((form) => haystack.includes(form))) {
            matched += 1;
            if (forms.some((form) => name.includes(form))) inName += 1;
          }
        }
        return { row, position, matched, inName };
      })
      .sort(
        (a, b) =>
          b.matched - a.matched || b.inName - a.inName || a.position - b.position,
      );

    const items = ranked.slice(0, limit).map(({ row }) => ({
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

const SEARCHABLE_FIELDS = ["name", "brand", "category", "description"] as const;

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;

/** Lowercase, drop Arabic diacritics and tatweel, unify alef, taa marbuta and alef maqsura. */
function normalizeText(value: string): string {
  return value
    .replace(ARABIC_DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0629/g, "\u0647")
    .replace(/\u0649/g, "\u064A")
    .toLowerCase()
    .trim();
}

/** Arabic phrases that mean one English term, applied before the query is split. */
const PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/سماعه راس/gu, " headset "],
  [/سماعات راس/gu, " headset "],
  [/لوحه مفاتيح/gu, " keyboard "],
  [/مكبر صوت/gu, " speaker "],
  [/باور بانك/gu, " power bank "],
  [/لاب توب/gu, " laptop "],
  [/اتش بي/gu, " hp "],
  [/هارد درايف/gu, " storage "],
  [/هارد ديسك/gu, " storage "],
  [/hard drive/gu, " storage "],
  [/hard disk/gu, " storage "],
];

/** Single words, Arabic and a few English synonyms, mapped to the catalogue's wording. */
const TERMS: Readonly<Record<string, string>> = {
  // audio
  "سماعه": "headphone",
  "سماعات": "headphone",
  "هيدفون": "headphone",
  "ايربودز": "headphone",
  "ايربود": "headphone",
  "سبيكر": "speaker",
  "مكبر": "speaker",
  "سماعهاذن": "headphone",
  // computers
  "لابتوب": "laptop",
  "لاب": "laptop",
  "كمبيوتر": "laptop",
  "كمبيوترمحمول": "laptop",
  // phones
  "موبايل": "phone",
  "تليفون": "phone",
  "هاتف": "phone",
  "جوال": "phone",
  "ايفون": "iphone",
  // power and peripherals
  "شاحن": "charger",
  "شواحن": "charger",
  "ماوس": "mouse",
  "ماوسه": "mouse",
  "كيبورد": "keyboard",
  "بطاريه": "power bank",
  "باوربانك": "power bank",
  "فلاشه": "usb flash",
  "ميموري": "usb flash",
  // imaging, wearables, other
  "كاميرا": "camera",
  "كاميره": "camera",
  "ساعه": "watch",
  "ساعات": "watch",
  "درون": "drone",
  "طايره": "drone",
  "شاشه": "tv",
  "تلفزيون": "tv",
  "طابعه": "printer",
  // brands
  "سامسونج": "samsung",
  "ابل": "apple",
  "سوني": "sony",
  "هواوي": "huawei",
  "لينوفو": "lenovo",
  "ديل": "dell",
  "اسوس": "asus",
  "لوجيتك": "logitech",
  // English synonyms
  "mobile": "phone",
  "cellphone": "phone",
  "notebook": "laptop",
  "earbuds": "headphone",
  "earbud": "headphone",
  "airpods": "headphone",
  "ssd": "storage",
};

function searchTokens(query: string): string[] {
  let working = normalizeText(query);
  for (const [pattern, replacement] of PHRASES) {
    working = working.replace(pattern, replacement);
  }
  const tokens: string[] = [];
  for (const raw of working.split(/[^\p{L}\p{N}]+/u)) {
    if (!raw) continue;
    for (const part of (TERMS[raw] ?? raw).split(/\s+/u)) {
      if (part && !tokens.includes(part)) tokens.push(part);
    }
  }
  return tokens.slice(0, MAX_TOKENS);
}

/** A trailing plural s is dropped so "headphones" also matches "headphone". */
function singularForms(token: string): string[] {
  if (token.length > 3 && token.endsWith("s")) return [token, token.slice(0, -1)];
  return [token];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
