import { getDb } from "@/lib/db";
import type { BrandDocument } from "@/lib/models";
import { internalError, success } from "@/lib/api-response";

export async function GET() {
  try {
    const brands = await (
      await getDb()
    )
      .collection<BrandDocument>("brands")
      .find({}, { projection: { _id: 0 } })
      .sort({ name: 1 })
      .toArray();
    return success(brands, brands.length);
  } catch {
    return internalError();
  }
}
