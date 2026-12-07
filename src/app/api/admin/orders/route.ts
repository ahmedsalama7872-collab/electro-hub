import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { failure, internalError, success } from "@/lib/api-response";
import { getDb } from "@/lib/db";
import type { OrderDocument, UserDocument } from "@/lib/models";
import type { OrderStatus } from "@/lib/types";

const DAY_MS = 86_400_000;
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

type RecentOrder = Pick<
  OrderDocument,
  | "_id"
  | "userId"
  | "items"
  | "shippingAddress"
  | "subtotal"
  | "shipping"
  | "total"
  | "createdAt"
  | "status"
> & {
  customer?: Pick<UserDocument, "name" | "email" | "phone">;
};

type TodayTotals = { orders: number; revenue: number };
type OrderCounts = {
  today: TodayTotals[];
  open: Array<{ count: number }>;
  total: Array<{ count: number }>;
  latest: Array<{ createdAt: Date }>;
};

/** Midnight of the customer's current day, as a UTC instant. */
function startOfDay(now: Date, tzOffsetMinutes: number): Date {
  const offsetMs = tzOffsetMinutes * 60_000;
  const localNow = now.getTime() - offsetMs;
  return new Date(Math.floor(localNow / DAY_MS) * DAY_MS + offsetMs);
}

function clampNumber(
  value: string | null,
  min: number,
  max: number,
  fallback: number,
) {
  if (value === null || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.trunc(parsed), min), max);
}

export async function GET(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    if (user.role !== "admin") return failure("Admin access required.", 403);

    const params = request.nextUrl.searchParams;
    const limit = clampNumber(params.get("limit"), 1, MAX_LIMIT, DEFAULT_LIMIT);
    // getTimezoneOffset() of the admin's browser, so "today" means his day.
    const tzOffset = clampNumber(params.get("tzOffset"), -840, 840, 0);
    const now = new Date();
    const startOfToday = startOfDay(now, tzOffset);

    const orders = (await getDb()).collection<OrderDocument>("orders");
    const [recent, counts] = await Promise.all([
      orders
        .aggregate<RecentOrder>([
          { $sort: { createdAt: -1 } },
          { $limit: limit },
          {
            $lookup: {
              from: "users",
              localField: "userId",
              foreignField: "_id",
              as: "customer",
            },
          },
          { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              userId: 1,
              items: 1,
              shippingAddress: 1,
              subtotal: 1,
              shipping: 1,
              total: 1,
              createdAt: 1,
              status: 1,
              "customer.name": 1,
              "customer.email": 1,
              "customer.phone": 1,
            },
          },
        ])
        .toArray(),
      orders
        .aggregate<OrderCounts>([
          {
            $facet: {
              today: [
                { $match: { createdAt: { $gte: startOfToday } } },
                {
                  $group: {
                    _id: null,
                    orders: { $sum: 1 },
                    revenue: {
                      $sum: {
                        $cond: [{ $eq: ["$status", "cancelled"] }, 0, "$total"],
                      },
                    },
                  },
                },
              ],
              open: [
                { $match: { status: { $nin: ["delivered", "cancelled"] } } },
                { $count: "count" },
              ],
              total: [{ $count: "count" }],
              latest: [
                { $sort: { createdAt: -1 } },
                { $limit: 1 },
                { $project: { createdAt: 1 } },
              ],
            },
          },
        ])
        .next(),
    ]);

    const rows = recent.map((order) => ({
      id: order._id.toHexString(),
      status: order.status ?? ("placed" as OrderStatus),
      createdAt: order.createdAt.toISOString(),
      items: order.items,
      itemCount: order.items.reduce((sum, line) => sum + line.count, 0),
      subtotal: order.subtotal,
      shipping: order.shipping,
      total: order.total,
      shippingAddress: order.shippingAddress,
      customer: order.customer
        ? {
            id: order.userId.toHexString(),
            name: order.customer.name,
            email: order.customer.email,
            phone: order.customer.phone,
          }
        : null,
    }));

    const today = counts?.today[0];
    return success(
      {
        orders: rows,
        summary: {
          ordersToday: today?.orders ?? 0,
          revenueToday: today?.revenue ?? 0,
          openOrders: counts?.open[0]?.count ?? 0,
          totalOrders: counts?.total[0]?.count ?? 0,
          lastOrderAt: counts?.latest[0]?.createdAt?.toISOString() ?? null,
        },
        windowStart: startOfToday.toISOString(),
        serverTime: now.toISOString(),
      },
      rows.length,
    );
  } catch {
    return internalError();
  }
}
