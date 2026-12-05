import bcrypt from "bcryptjs";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { ObjectId } from "mongodb";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import type { UserDocument } from "@/lib/models";

const tokenPayloadSchema = z.object({ sub: z.string().min(1) });
export const signupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  phone: z.string().trim().min(5).max(30),
});
export const signinSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured.");
  return secret;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, jwtSecret(), { expiresIn: "7d" });
}

function tokenFromRequest(request: Request): string | null {
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("token="));
  if (!cookie) return null;
  const value = cookie.slice("token=".length);
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function optionalUser(
  request: NextRequest,
): Promise<UserDocument | null> {
  const token = tokenFromRequest(request);
  if (!token) return null;
  const secret = jwtSecret();
  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });
  } catch {
    return null;
  }
  if (typeof decoded === "string") return null;
  const payload = tokenPayloadSchema.safeParse(decoded);
  if (!payload.success || !ObjectId.isValid(payload.data.sub)) return null;
  const db = await getDb();
  return db.collection<UserDocument>("users").findOne({
    _id: new ObjectId(payload.data.sub),
  });
}

export async function currentUser(request: NextRequest) {
  return optionalUser(request);
}
