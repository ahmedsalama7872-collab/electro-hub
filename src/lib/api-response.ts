import { NextResponse } from "next/server";

export function success<T>(data: T, results: number, status = 200) {
  return NextResponse.json({ results, data }, { status });
}

export function failure(message: string, status: number) {
  return NextResponse.json({ status: "fail", message }, { status });
}

export function internalError() {
  return failure("An unexpected server error occurred.", 500);
}

export function publicUser(user: {
  _id: { toHexString(): string };
  name: string;
  email: string;
  phone: string;
  role?: "user" | "admin";
  createdAt: Date;
}) {
  return {
    id: user._id.toHexString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role ?? "user",
    createdAt: user.createdAt,
  };
}
