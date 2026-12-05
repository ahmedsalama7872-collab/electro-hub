import { NextResponse } from "next/server";
import { success } from "@/lib/api-response";

export async function POST() {
  const response = success({ signedOut: true }, 1);
  response.cookies.set("token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
