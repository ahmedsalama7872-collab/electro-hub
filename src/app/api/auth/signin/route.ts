import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { signToken, signinSchema, verifyPassword } from "@/lib/auth";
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
    const parsed = signinSchema.safeParse(body);
    if (!parsed.success) {
      return failure(
        parsed.error.issues[0]?.message ?? "Invalid signin details.",
        400,
      );
    }
    const db = await getDb();
    const user = await db.collection<UserDocument>("users").findOne({
      email: parsed.data.email.toLowerCase(),
    });
    if (!user || !(await verifyPassword(parsed.data.password, user.password))) {
      return failure("Email or password is incorrect.", 401);
    }
    const response = NextResponse.json({
      results: 1,
      data: { user: publicUser(user) },
    });
    response.cookies.set("token", signToken(user._id.toHexString()), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return response;
  } catch {
    return internalError();
  }
}
