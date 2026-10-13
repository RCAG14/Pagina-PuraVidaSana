export function isSupabaseUnreachable(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.message} ${error.cause ?? ""}`
      : error && typeof error === "object" && "message" in error
        ? String((error as { message?: string }).message)
        : String(error ?? "");

  return /fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT|ECONNREFUSED|getaddrinfo|Failed to fetch|NetworkError|Non-existent domain/i.test(
    message
  );
}

export const SUPABASE_DOWN_MESSAGE =
  "No se pudo conectar a Supabase. El inventario se está guardando en este servidor (archivo local) hasta que el proyecto vuelva a estar disponible.";

/** La base de datos todavía tiene la restricción vieja de categorías fijas. */
export function isCategoryConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: string; message?: string };
  return code === "23514" && /products_category_check/.test(message ?? "");
}

export const CATEGORY_CONSTRAINT_MESSAGE =
  "La base de datos aún no acepta categorías nuevas. Ejecuta supabase/migrations/permitir-categorias-personalizadas.sql en Supabase → SQL Editor.";
