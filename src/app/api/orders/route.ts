import { ObjectId } from "mongodb";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type {
  CartDocument,
  OrderDocument,
  OrderLine,
  ProductDocument,
} from "@/lib/models";
import { failure, internalError, success } from "@/lib/api-response";

const orderBody = z.object({
  shippingAddress: z.object({
    details: z.string().trim().min(3).max(250),
    phone: z.string().trim().min(5).max(30),
    city: z.string().trim().min(2).max(100),
  }),
});

export async function POST(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const body: unknown = await request.json().catch(() => null);
    const parsed = orderBody.safeParse(body);
    if (!parsed.success) {
      return failure(
        parsed.error.issues[0]?.message ?? "Invalid order details.",
        400,
      );
    }
    const db = await getDb();
    const cart = await db.collection<CartDocument>("carts").findOne({
      userId: user._id,
    });
    if (!cart?.items.length) return failure("Your cart is empty.", 400);
    const productIds = cart.items.map((item) => item.productId);
    const products = await db
      .collection<ProductDocument>("products")
      .find({ _id: { $in: productIds } })
      .toArray();
    const productById = new Map(
      products.map((product) => [product.id, product]),
    );
    const lines: OrderLine[] = [];
    for (const item of cart.items) {
      const product = productById.get(item.productId);
      if (!product || product.priceStatus !== "available") {
        return failure("A product in your cart is unavailable.", 409);
      }
      lines.push({
        productId: product.id,
        name: product.name,
        image: product.image,
        price: product.price,
        count: item.count,
      });
    }
    const subtotal = lines.reduce(
      (sum, item) => sum + item.price * item.count,
      0,
    );
    const shipping = subtotal >= 500 ? 0 : 120;
    const order: OrderDocument = {
      _id: new ObjectId(),
      userId: user._id,
      items: lines,
      shippingAddress: parsed.data.shippingAddress,
      subtotal,
      shipping,
      total: subtotal + shipping,
      status: "placed",
      createdAt: new Date(),
    };
    await db.collection<OrderDocument>("orders").insertOne(order);
    await db
      .collection<CartDocument>("carts")
      .updateOne(
        { userId: user._id },
        { $set: { items: [], updatedAt: new Date() } },
      );
    const { userId, ...orderData } = order;
    void userId;
    return success(
      { order: { ...orderData, id: order._id.toHexString() } },
      1,
      201,
    );
  } catch {
    return internalError();
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    const orders = await (
      await getDb()
    )
      .collection<OrderDocument>("orders")
      .find({ userId: user._id })
      .sort({ createdAt: -1 })
      .toArray();
    const data = orders.map(({ _id, userId, ...order }) => {
      void userId;
      return {
        ...order,
        status: order.status ?? "placed",
        id: _id.toHexString(),
      };
    });
    return success({ orders: data }, data.length);
  } catch {
    return internalError();
  }
}
