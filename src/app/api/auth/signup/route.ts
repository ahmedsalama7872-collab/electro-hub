import { MongoServerError, ObjectId } from "mongodb";
import { getDb } from "@/lib/db";
import { hashPassword, signupSchema } from "@/lib/auth";
import type { UserDocument } from "@/lib/models";
import {
  failure,
  internalError,
  publicUser,
  success,
} from "@/lib/api-response";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return failure(
        parsed.error.issues[0]?.message ?? "Invalid signup details.",
        400,
      );
    }
    const db = await getDb();
    const users = db.collection<UserDocument>("users");
    await users.createIndex({ email: 1 }, { unique: true });
    const email = parsed.data.email.toLowerCase();
    if (await users.findOne({ email }))
      return failure("An account with this email already exists.", 409);
    const user: UserDocument = {
      _id: new ObjectId(),
      name: parsed.data.name,
      email,
      password: await hashPassword(parsed.data.password),
      phone: parsed.data.phone,
      role: "user",
      createdAt: new Date(),
    };
    await users.insertOne(user);
    return success({ user: publicUser(user) }, 1, 201);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return failure("An account with this email already exists.", 409);
    }
    return internalError();
  }
}
