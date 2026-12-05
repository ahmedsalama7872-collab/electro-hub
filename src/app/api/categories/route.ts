import { getDb } from "@/lib/db";
import type { CategoryDocument } from "@/lib/models";
import { internalError, success } from "@/lib/api-response";

export async function GET() {
  try {
    const categories = await (
      await getDb()
    )
      .collection<CategoryDocument>("categories")
      .find({}, { projection: { _id: 0 } })
      .sort({ name: 1 })
      .toArray();
    return success(categories, categories.length);
  } catch {
    return internalError();
  }
}
