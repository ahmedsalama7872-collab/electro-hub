import type { NextRequest } from "next/server";
import { optionalUser } from "@/lib/auth";
import {
  failure,
  internalError,
  publicUser,
  success,
} from "@/lib/api-response";

export async function GET(request: NextRequest) {
  try {
    const user = await optionalUser(request);
    if (!user) return failure("Authentication required.", 401);
    return success({ user: publicUser(user) }, 1);
  } catch {
    return internalError();
  }
}
