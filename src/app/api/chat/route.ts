import { z } from "zod";
import type { Collection, ObjectId } from "mongodb";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { GET as getRecommendations } from "@/app/api/recommendations/route";
import { failure, internalError, success } from "@/lib/api-response";
import { getDb } from "@/lib/db";
import type {
  BrandDocument,
  CategoryDocument,
  OrderDocument,
  ProductDocument,
} from "@/lib/models";

const messageSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      }),
    )
    .max(20)
    .default([]),
});

type ChatHistoryItem = z.infer<typeof messageSchema>["history"][number];
type ChatProduct = {
  productId: string;
  name: string;
  image: string;
  price: number;
};
type ChatData = {
  reply: string;
  products: ChatProduct[];
  quickReplies: string[];
};

const productProjection = {
  _id: 1,
  name: 1,
  image: 1,
  price: 1,
};
const stopWords = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "can",
  "you",
  "show",
  "find",
  "want",
  "need",
  "have",
  "please",
  "product",
  "products",
  "عايز",
  "عاوزه",
  "ممكن",
  "لو",
  "سمحت",
  "من",
  "على",
  "في",
  "عن",
  "ايه",
  "اي",
  "عايزه",
  "compare",
  "قارن",
  "بين",
  "and",
  "versus",
  "vs",
]);

function normalize(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/[\u064b-\u065f\u0670]/gu, "")
    .replace(/[أإآ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function tokensFrom(value: string): string[] {
  return normalize(value)
    .split(/\s+/u)
    .filter((word) => word.length >= 2 && !stopWords.has(word));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toChatProduct(product: ProductDocument): ChatProduct {
  return {
    productId: product.id,
    name: product.name,
    image: product.image,
    price: product.price,
  };
}

function hasAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function isGreeting(message: string): boolean {
  const text = normalize(message);
  return hasAny(text, [
    /^(اهلا|اهلين|مرحبا|السلام عليكم|صباح الخير|مساء الخير)( يا)?/u,
    /^(hi|hello|hey|good morning|good evening)\b/u,
  ]);
}

function isOrderQuestion(message: string): boolean {
  const text = normalize(message);
  return hasAny(text, [
    /فين.*(اوردر|طلب)/u,
    /(اوردر|طلب).*فين/u,
    /(حاله|تتبع).*(اوردر|طلب)/u,
    /\b(order status|where is my order|track my order)\b/u,
  ]);
}

function parsePriceLimit(message: string): number | null {
  const westernDigits = message
    .replace(/[٠-٩]/gu, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/gu, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
  const match = westernDigits.match(
    /(?:تحت|اقل من|أقل من|ارخص من|أرخص من|under|below|less than)\s*([\d,]+(?:\.\d+)?)/iu,
  );
  if (!match?.[1]) return null;
  const amount = Number(match[1].replace(/,/gu, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function formatPrice(price: number): string {
  return `${price.toLocaleString("en-US")} جنيه`;
}

async function queryNamedProducts(
  products: Collection<ProductDocument>,
  message: string,
): Promise<ProductDocument[]> {
  const tokens = tokensFrom(message);
  if (!tokens.length) return [];
  const filters = tokens.map((token) => ({
    name: { $regex: escapeRegex(token), $options: "i" },
  }));
  const results = await products
    .find({ $or: filters })
    .sort({ rating: -1, price: 1 })
    .limit(20)
    .toArray();
  return results
    .map((product) => ({
      product,
      score: tokens.reduce(
        (count, token) =>
          count + (normalize(product.name).includes(token) ? 1 : 0),
        0,
      ),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.product.price - b.product.price)
    .slice(0, 8)
    .map((item) => item.product);
}

async function queryTaxonomyProducts(
  message: string,
): Promise<ProductDocument[]> {
  const db = await getDb();
  const [brands, categories] = await Promise.all([
    db.collection<BrandDocument>("brands").find({}, { projection: { name: 1 } }).toArray(),
    db
      .collection<CategoryDocument>("categories")
      .find({}, { projection: { name: 1 } })
      .toArray(),
  ]);
  const normalizedMessage = ` ${normalize(message)} `;
  const matchedBrands = brands
    .map((item) => item.name)
    .filter((name) => normalizedMessage.includes(` ${normalize(name)} `));
  const matchedCategories = categories
    .map((item) => item.name)
    .filter((name) => normalizedMessage.includes(` ${normalize(name)} `));
  if (!matchedBrands.length && !matchedCategories.length) return [];
  const clauses = [
    ...(matchedBrands.length ? [{ brand: { $in: matchedBrands } }] : []),
    ...(matchedCategories.length
      ? [{ category: { $in: matchedCategories } }]
      : []),
  ];
  return db
    .collection<ProductDocument>("products")
    .find({ $or: clauses })
    .sort({ rating: -1, price: 1 })
    .limit(4)
    .toArray();
}

function withQuickReplies(
  reply: string,
  products: ProductDocument[],
  quickReplies: string[],
): ChatData {
  return { reply, products: products.map(toChatProduct), quickReplies };
}

async function latestOrderReply(
  userId: ObjectId,
): Promise<ChatData> {
  const db = await getDb();
  const order = await db
    .collection<OrderDocument>("orders")
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(1)
    .next();
  if (!order) {
    return withQuickReplies(
      "ملقتش أوردر مسجل على حسابك لحد دلوقتي.",
      [],
      ["شوف المنتجات", "اسأل عن التوصيل"],
    );
  }
  const itemCount = order.items.reduce((sum, item) => sum + item.count, 0);
  const shortId = order._id.toHexString().slice(-6).toUpperCase();
  const reply = `آخر أوردر ليك رقم ${shortId} بتاريخ ${order.createdAt.toLocaleDateString("ar-EG")}، فيه ${itemCount} منتج وإجماليه ${formatPrice(order.total)}.`;
  return withQuickReplies(reply, [], ["اسأل عن أوردر تاني", "شوف المنتجات"]);
}

function compareReply(products: ProductDocument[]): ChatData {
  const [first, second] = products;
  if (!first || !second) {
    return withQuickReplies(
      "اكتب اسم المنتجين اللي عايز تقارن بينهم، وأنا أوضحلك فرق السعر.",
      products,
      ["قارن بين سماعتين", "دور على لابتوب"],
    );
  }
  const difference = Math.abs(first.price - second.price);
  const reply = `${first.name} سعره ${formatPrice(first.price)}، و${second.name} سعره ${formatPrice(second.price)}؛ الفرق بينهم ${formatPrice(difference)}.`;
  return withQuickReplies(reply, [first, second], ["شوف منتجات أرخص", "قارن منتجين تانيين"]);
}

async function queryComparedProducts(
  products: Collection<ProductDocument>,
  message: string,
): Promise<ProductDocument[]> {
  const names = message
    .replace(/\bcompare\b|قارن|مقارنه/giu, " ")
    .replace(/^\s*(between|بين)\s*/iu, "")
    .split(/\s+(?:and|و|vs\.?|versus)\s+|[,،]/iu)
    .map((part) => part.trim())
    .filter(Boolean);
  if (names.length < 2) return [];
  const matched = await Promise.all(
    names.slice(0, 2).map(async (name) => {
      const results = await queryNamedProducts(products, name);
      return results[0];
    }),
  );
  if (!matched[0] || !matched[1] || matched[0].id === matched[1].id) return [];
  return [matched[0], matched[1]];
}

async function fallbackRecommendations(request: NextRequest): Promise<ChatData> {
  const recommendationResponse = await getRecommendations(request);
  const payload: unknown = await recommendationResponse.json();
  if (
    !recommendationResponse.ok ||
    typeof payload !== "object" ||
    payload === null ||
    !("data" in payload)
  ) {
    return withQuickReplies(
      "أقدر أساعدك تلاقي منتج مناسب. قولي بتدور على إيه؟",
      [],
      ["منتجات صوت", "أرخص من 3000"],
    );
  }
  const data = payload.data;
  if (
    typeof data !== "object" ||
    data === null ||
    !("items" in data) ||
    !Array.isArray(data.items)
  ) {
    return withQuickReplies(
      "أقدر أساعدك تلاقي منتج مناسب. قولي بتدور على إيه؟",
      [],
      ["منتجات صوت", "أرخص من 3000"],
    );
  }
  const items = data.items.slice(0, 4).flatMap((item) => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("productId" in item) ||
      typeof item.productId !== "string"
    ) {
      return [];
    }
    return [item.productId];
  });
  if (!items.length) {
    return withQuickReplies(
      "مش لاقي ترشيحات مناسبة حاليًا، جرّب تسألني عن فئة أو سعر معين.",
      [],
      ["منتجات صوت", "أرخص من 3000"],
    );
  }
  const db = await getDb();
  const found = await db
    .collection<ProductDocument>("products")
    .find({ _id: { $in: items } })
    .toArray();
  return withQuickReplies(
    "دي شوية اختيارات ممكن تناسبك من ترشيحات المتجر.",
    found.slice(0, 4),
    ["شوف منتجات أرخص", "دور على فئة معينة"],
  );
}

async function polishReply(
  template: string,
  message: string,
  history: ChatHistoryItem[],
  products: ChatProduct[],
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return template;
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.3,
        max_tokens: 120,
        messages: [
          {
            role: "system",
            content:
              "اكتب ردًا قصيرًا بالمصري في جملة أو جملتين. استخدم الحقائق الموجودة فقط في الرد الأساسي والمنتجات المسترجعة. ممنوع اختراع أو ذكر أي منتج أو سعر غير موجود في قائمة المنتجات. لا تغيّر أسماء المنتجات أو أسعارها.",
          },
          ...history.slice(-10).map((item) => ({
            role: item.role,
            content: item.content,
          })),
          {
            role: "user",
            content: JSON.stringify({
              message,
              knownReply: template,
              retrievedProducts: products,
            }),
          },
        ],
      }),
    });
    if (!response.ok) return template;
    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null || !("choices" in payload)) {
      return template;
    }
    const choices = payload.choices;
    if (!Array.isArray(choices)) return template;
    const first = choices[0];
    if (
      typeof first !== "object" ||
      first === null ||
      !("message" in first) ||
      typeof first.message !== "object" ||
      first.message === null ||
      !("content" in first.message) ||
      typeof first.message.content !== "string"
    ) {
      return template;
    }
    return first.message.content.trim() || template;
  } catch {
    return template;
  }
}

function isCompareQuestion(message: string): boolean {
  return hasAny(normalize(message), [/\bcompare\b/u, /قارن/u, /مقارنه/u]);
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return failure(parsed.error.issues[0]?.message ?? "الرسالة غير صالحة.", 400);
    }

    const { message, history } = parsed.data;
    const user = await optionalUser(request);
    const db = await getDb();
    const normalizedMessage = normalize(message);
    let result: ChatData;

    if (isGreeting(message)) {
      result = withQuickReplies(
        "أهلاً بيك في Electro Hub! أقدر أساعدك في المنتجات والأسعار والطلبات.",
        [],
        ["دور على منتج", "أرخص من 3000", "فين الأوردر بتاعي"],
      );
    } else if (isOrderQuestion(message)) {
      result = user
        ? await latestOrderReply(user._id)
        : withQuickReplies(
            "سجّل دخولك الأول عشان أقدر أراجع آخر أوردر ليك.",
            [],
            ["تسجيل الدخول", "اسأل عن منتج"],
          );
    } else {
      const priceLimit = parsePriceLimit(message);
      if (priceLimit !== null) {
        const products = await db
          .collection<ProductDocument>("products")
          .find({ price: { $lt: priceLimit } })
          .sort({ price: 1 })
          .limit(4)
          .toArray();
        const reply = products.length
          ? `لقيتلك ${products.length} منتجات أقل من ${formatPrice(priceLimit)}.`
          : `ملقتش منتجات أقل من ${formatPrice(priceLimit)}. جرّب تزود الميزانية شوية.`;
        result = withQuickReplies(reply, products, ["شوف منتجات أغلى", "دور على فئة"]);
      } else {
        const [taxonomyProducts, namedProducts] = await Promise.all([
          queryTaxonomyProducts(message),
          queryNamedProducts(db.collection<ProductDocument>("products"), message),
        ]);
        const compare = isCompareQuestion(normalizedMessage);
        if (compare) {
          result = compareReply(
            await queryComparedProducts(
              db.collection<ProductDocument>("products"),
              message,
            ),
          );
        } else if (taxonomyProducts.length) {
          result = withQuickReplies(
            `دي اختيارات من ${taxonomyProducts[0]?.category ?? "المنتجات"} ممكن تعجبك.`,
            taxonomyProducts,
            ["قارن بين منتجين", "شوف فئة تانية"],
          );
        } else if (namedProducts.length) {
          result = withQuickReplies(
            `لقيتلك ${namedProducts.length} منتجات قريبة من اللي بتدور عليه.`,
            namedProducts.slice(0, 4),
            ["قارن بين منتجين", "شوف منتجات أرخص"],
          );
        } else {
          result = await fallbackRecommendations(request);
        }
      }
    }

    result.reply = await polishReply(
      result.reply,
      message,
      history,
      result.products,
    );
    return success(result, 1);
  } catch {
    return internalError();
  }
}
