"use client";

import { useMemo, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useStore } from "@/store/useStore";
import {
  getAllCategories,
  MAX_CATEGORY_LENGTH,
  normalizeCategory,
  sameCategory,
} from "@/lib/categories";

const inputClass =
  "w-full rounded-xl border border-forest/15 bg-surface px-3 py-2 text-sm outline-none focus:border-leaf";

type Action =
  | { kind: "rename"; name: string; value: string }
  | { kind: "delete"; name: string; moveTo: string };

export function CategoryManager() {
  const products = useStore((s) => s.products);
  const stored = useStore((s) => s.categories);
  const createCategory = useStore((s) => s.createCategory);
  const renameCategory = useStore((s) => s.renameCategory);
  const deleteCategory = useStore((s) => s.deleteCategory);

  const categories = useMemo(
    () => getAllCategories(products, stored),
    [products, stored]
  );
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      const key = p.category.toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [products]);
  const countOf = (name: string) => counts.get(name.toLowerCase()) ?? 0;

  const [newName, setNewName] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (fn: () => Promise<{ ok: boolean; message?: string }>, ok: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const result = await fn();
    setBusy(false);
    if (!result.ok) {
      setError(result.message ?? "No se pudo guardar en el servidor.");
      return false;
    }
    setNotice(ok);
    return true;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = normalizeCategory(newName);
    if (!name) {
      setError("Escribe un nombre válido para la categoría.");
      return;
    }
    if (categories.some((c) => sameCategory(c, name))) {
      setError(`La categoría "${name}" ya existe.`);
      return;
    }
    if (await run(() => createCategory(name), `Categoría "${name}" creada.`)) {
      setNewName("");
    }
  };

  const saveRename = async (from: string, value: string) => {
    const to = normalizeCategory(value);
    if (!to) {
      setError("Escribe un nombre válido para la categoría.");
      return;
    }
    if (to === from) {
      setAction(null);
      return;
    }
    const merging = categories.some(
      (c) => !sameCategory(c, from) && sameCategory(c, to)
    );
    if (
      merging &&
      !confirm(
        `Ya existe la categoría "${to}". ¿Unir "${from}" con ella? Sus productos pasarán a "${to}".`
      )
    ) {
      return;
    }
    const count = countOf(from);
    const ok = await run(
      () => renameCategory(from, to),
      merging
        ? `"${from}" se unió con "${to}".`
        : `Categoría renombrada a "${to}"${count ? ` (${count} producto(s) actualizados)` : ""}.`
    );
    if (ok) setAction(null);
  };

  const confirmDelete = async (name: string, moveTo: string) => {
    const count = countOf(name);
    if (count > 0 && !moveTo) {
      setError("Elige a qué categoría mover sus productos.");
      return;
    }
    if (
      count === 0 &&
      !confirm(`¿Eliminar la categoría "${name}"?`)
    ) {
      return;
    }
    const ok = await run(
      () => deleteCategory(name, count > 0 ? moveTo : undefined),
      count > 0
        ? `Categoría "${name}" eliminada. ${count} producto(s) movidos a "${moveTo}".`
        : `Categoría "${name}" eliminada.`
    );
    if (ok) setAction(null);
  };

  return (
    <section className="rounded-2xl border border-forest/10 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-1">
        <h3 className="font-display text-xl font-bold text-forest">Categorías</h3>
        <p className="text-sm text-ink/60">
          Crea, renombra o elimina categorías. Al renombrar, sus productos se
          actualizan solos; al eliminar una con productos, elige a cuál
          moverlos.
        </p>
      </div>

      <form onSubmit={add} className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={newName}
          maxLength={MAX_CATEGORY_LENGTH}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nombre de la nueva categoría"
          className={`${inputClass} sm:max-w-sm`}
        />
        <Button type="submit" variant="secondary" size="sm" disabled={busy}>
          <Plus size={16} />
          Agregar categoría
        </Button>
      </form>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {notice && <p className="mb-3 text-sm text-leaf">{notice}</p>}

      <ul className="divide-y divide-soft rounded-xl border border-forest/10">
        {categories.map((name) => {
          const count = countOf(name);
          const editing = action?.kind === "rename" && action.name === name;
          const deleting = action?.kind === "delete" && action.name === name;
          const others = categories.filter((c) => c !== name);

          return (
            <li key={name} className="px-4 py-3">
              {editing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveRename(name, action.value);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    autoFocus
                    value={action.value}
                    maxLength={MAX_CATEGORY_LENGTH}
                    onChange={(e) =>
                      setAction({ kind: "rename", name, value: e.target.value })
                    }
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg p-2 text-leaf"
                    aria-label="Guardar nombre"
                  >
                    <Check size={18} className="pop-glow hover:text-forest" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAction(null)}
                    className="rounded-lg p-2 text-ink/50"
                    aria-label="Cancelar"
                  >
                    <X size={18} className="pop-glow hover:text-forest" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-forest">{name}</p>
                    <p className="text-xs text-ink/50">
                      {count} producto{count === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setAction({ kind: "rename", name, value: name });
                      }}
                      className="rounded-lg p-2 text-forest"
                      aria-label={`Renombrar ${name}`}
                    >
                      <Pencil size={16} className="pop-glow hover:text-leaf" />
                    </button>
                    <button
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        if (count === 0) {
                          confirmDelete(name, "");
                          return;
                        }
                        setAction({ kind: "delete", name, moveTo: others[0] ?? "" });
                      }}
                      disabled={busy}
                      className="rounded-lg p-2 text-red-600"
                      aria-label={`Eliminar ${name}`}
                    >
                      <Trash2 size={16} className="pop-glow hover:text-red-500" />
                    </button>
                  </div>
                </div>
              )}

              {deleting && (
                <div className="mt-3 rounded-xl bg-surface p-3">
                  {others.length === 0 ? (
                    <p className="text-sm text-ink/70">
                      Crea otra categoría primero para mover sus {count} producto(s).
                    </p>
                  ) : (
                    <>
                      <label className="block text-sm text-ink/70">
                        Mover sus {count} producto(s) a:
                        <select
                          value={action.moveTo}
                          onChange={(e) =>
                            setAction({ kind: "delete", name, moveTo: e.target.value })
                          }
                          className={`${inputClass} mt-1.5 bg-white`}
                        >
                          {others.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="mt-3 flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setAction(null)}
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          disabled={busy}
                          onClick={() => confirmDelete(name, action.moveTo)}
                        >
                          Mover y eliminar
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {categories.length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-ink/50">
            Todavía no hay categorías.
          </li>
        )}
      </ul>
    </section>
  );
}
