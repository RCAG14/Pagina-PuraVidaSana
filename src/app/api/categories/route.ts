import { NextResponse } from "next/server";
import { readJson } from "@/lib/server-data";
import { CATEGORIES_KEY, sanitizeCategoryList } from "@/lib/categories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// categories: null significa que el admin aún no guardó una lista propia
// (se usan las categorías base).
export async function GET() {
  const stored = await readJson(CATEGORIES_KEY);
  return NextResponse.json({
    ok: true,
    categories: stored ? sanitizeCategoryList(stored) : null,
  });
}
