import type { Category, Product } from "@/types";

export const BASE_CATEGORIES: Category[] = [
  "Suplementos",
  "Vitaminas",
  "Cosmética Natural",
  "Proteínas",
];

export const MAX_CATEGORY_LENGTH = 60;
export const MAX_CATEGORIES = 100;

// Lista de categorías que el admin gestiona (crear, renombrar, eliminar).
export const CATEGORIES_KEY = "categories.json";

/** Normaliza el nombre de una categoría; devuelve null si es inválido. */
export function normalizeCategory(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().replace(/\s+/g, " ");
  if (!clean || clean.length > MAX_CATEGORY_LENGTH) return null;
  return clean;
}

export function sameCategory(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

/** Limpia una lista: nombres válidos, sin duplicados (ignorando mayúsculas). */
export function sanitizeCategoryList(input: unknown): Category[] {
  if (!Array.isArray(input)) return [];
  const result: Category[] = [];
  for (const value of input) {
    const c = normalizeCategory(value);
    if (c && !result.some((r) => sameCategory(r, c))) result.push(c);
    if (result.length >= MAX_CATEGORIES) break;
  }
  return result;
}

/**
 * Categorías guardadas por el admin (o las base si aún no guardó nada) +
 * cualquier categoría que tenga algún producto y no esté en la lista, para
 * que ningún producto quede con una categoría invisible.
 */
export function getAllCategories(
  products: Pick<Product, "category">[],
  stored: Category[] | null = null
): Category[] {
  const result = [...(stored ?? BASE_CATEGORIES)];
  const seen = new Set(result.map((c) => c.toLowerCase()));
  for (const p of products) {
    const c = normalizeCategory(p.category);
    if (c && !seen.has(c.toLowerCase())) {
      seen.add(c.toLowerCase());
      result.push(c);
    }
  }
  return result;
}
