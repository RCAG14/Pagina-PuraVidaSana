import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import { readJson, writeJson } from "@/lib/server-data";
import { listLocalProducts, moveLocalProductsCategory } from "@/lib/products-local";
import {
  CATEGORY_CONSTRAINT_MESSAGE,
  isCategoryConstraintError,
  isSupabaseUnreachable,
} from "@/lib/supabase/errors";
import { getServiceClient } from "@/lib/supabase/server";
import {
  BASE_CATEGORIES,
  CATEGORIES_KEY,
  MAX_CATEGORIES,
  normalizeCategory,
  sameCategory,
  sanitizeCategoryList,
} from "@/lib/categories";
import type { Category } from "@/types";

export const runtime = "nodejs";

async function readList(): Promise<Category[]> {
  const stored = await readJson(CATEGORIES_KEY);
  return stored ? sanitizeCategoryList(stored) : [...BASE_CATEGORIES];
}

// Patrón exacto para ilike (sin comodines), así coincide sin importar
// mayúsculas, igual que en la lista.
function exactPattern(name: string) {
  return name.replace(/[\\%_]/g, "\\$&");
}

/** Mueve los productos de `from` a `to`; devuelve cuántos se movieron. */
async function moveProducts(from: string, to: string): Promise<number> {
  try {
    const { data, error } = await getServiceClient()
      .from("products")
      .update({ category: to })
      .ilike("category", exactPattern(from))
      .select("id");
    if (error) {
      if (isSupabaseUnreachable(error)) return moveLocalProductsCategory(from, to);
      throw error;
    }
    return data?.length ?? 0;
  } catch (err) {
    if (isSupabaseUnreachable(err)) return moveLocalProductsCategory(from, to);
    throw err;
  }
}

async function countProducts(name: string): Promise<number> {
  const countLocal = async () =>
    (await listLocalProducts()).filter((p) => sameCategory(p.category, name)).length;
  try {
    const { count, error } = await getServiceClient()
      .from("products")
      .select("id", { count: "exact", head: true })
      .ilike("category", exactPattern(name));
    if (error) {
      if (isSupabaseUnreachable(error)) return countLocal();
      throw error;
    }
    return count ?? 0;
  } catch (err) {
    if (isSupabaseUnreachable(err)) return countLocal();
    throw err;
  }
}

function fail(message: string, status = 400) {
  return NextResponse.json({ ok: false, message }, { status });
}

// Crear una categoría nueva (puede quedar sin productos).
export async function POST(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const name = normalizeCategory(body?.name);
  if (!name) return fail("Escribe un nombre válido para la categoría.");

  const list = await readList();
  if (list.some((c) => sameCategory(c, name))) {
    return fail(`La categoría "${name}" ya existe.`, 409);
  }
  if (list.length >= MAX_CATEGORIES) {
    return fail(`Se permite un máximo de ${MAX_CATEGORIES} categorías.`);
  }

  const categories = [...list, name];
  try {
    await writeJson(CATEGORIES_KEY, categories);
  } catch {
    return fail("No se pudo guardar en el servidor.", 500);
  }
  return NextResponse.json({ ok: true, categories });
}

// Renombrar una categoría. Sus productos pasan al nuevo nombre; si el nuevo
// nombre ya existe, ambas categorías se fusionan.
export async function PATCH(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const from = normalizeCategory(body?.from);
  const to = normalizeCategory(body?.to);
  if (!from || !to) return fail("Escribe un nombre válido para la categoría.");

  const list = await readList();
  const existing = list.find((c) => !sameCategory(c, from) && sameCategory(c, to));
  const target = existing ?? to;

  let moved: number;
  try {
    moved = await moveProducts(from, target);
  } catch (err) {
    if (isCategoryConstraintError(err)) return fail(CATEGORY_CONSTRAINT_MESSAGE);
    return fail("No se pudieron actualizar los productos de la categoría.", 500);
  }

  const index = list.findIndex((c) => sameCategory(c, from));
  let categories: Category[];
  if (existing) {
    categories = list.filter((c) => !sameCategory(c, from));
  } else if (index !== -1) {
    categories = list.map((c, i) => (i === index ? target : c));
  } else {
    categories = [...list, target];
  }

  try {
    await writeJson(CATEGORIES_KEY, categories);
  } catch {
    return fail("No se pudo guardar en el servidor.", 500);
  }
  return NextResponse.json({ ok: true, categories, moved, merged: !!existing });
}

// Eliminar una categoría. Si tiene productos, se deben mover a otra
// categoría (`moveTo`).
export async function DELETE(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const name = normalizeCategory(body?.name);
  const moveTo = body?.moveTo == null ? null : normalizeCategory(body.moveTo);
  if (!name) return fail("Categoría inválida.");
  if (body?.moveTo != null && !moveTo) return fail("Categoría de destino inválida.");
  if (moveTo && sameCategory(moveTo, name)) {
    return fail("Elige una categoría de destino distinta.");
  }

  const list = await readList();
  let categories = list.filter((c) => !sameCategory(c, name));

  let moved = 0;
  try {
    if (moveTo) {
      const target = categories.find((c) => sameCategory(c, moveTo)) ?? moveTo;
      moved = await moveProducts(name, target);
      if (!categories.some((c) => sameCategory(c, target))) {
        categories = [...categories, target];
      }
    } else {
      // Sin destino solo se puede eliminar si no quedan productos en ella.
      const count = await countProducts(name);
      if (count > 0) {
        return fail(
          `La categoría "${name}" tiene ${count} producto(s). Elige a qué categoría moverlos.`,
          409
        );
      }
    }
  } catch (err) {
    if (isCategoryConstraintError(err)) return fail(CATEGORY_CONSTRAINT_MESSAGE);
    return fail("No se pudieron actualizar los productos de la categoría.", 500);
  }

  try {
    await writeJson(CATEGORIES_KEY, categories);
  } catch {
    return fail("No se pudo guardar en el servidor.", 500);
  }
  return NextResponse.json({ ok: true, categories, moved });
}
