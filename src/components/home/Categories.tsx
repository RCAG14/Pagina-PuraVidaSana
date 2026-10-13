"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Dumbbell, Flower2, Leaf, Pill, Salad } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { useStore } from "@/store/useStore";
import { getAllCategories, sameCategory } from "@/lib/categories";

const MAX_ITEMS = 8;

// Presentación de las categorías originales. Las que crea el admin usan la
// imagen de uno de sus productos y un ícono genérico.
const presets: Array<{
  category: string;
  description: string;
  icon: typeof Pill;
  image: string;
}> = [
  {
    category: "Suplementos",
    description: "Adaptógenos, omega y apoyo diario",
    icon: Salad,
    image: "/categorias/suplementos.png",
  },
  {
    category: "Vitaminas",
    description: "Defensas y energía esencial",
    icon: Pill,
    image: "/categorias/vitaminas.png",
  },
  {
    category: "Cosmética Natural",
    description: "Cuidado botánico sin agresivos",
    icon: Flower2,
    image: "/categorias/cosmetica-natural.png",
  },
  {
    category: "Proteínas",
    description: "Rendimiento y recuperación",
    icon: Dumbbell,
    image: "/categorias/proteinas.png",
  },
];

export function Categories() {
  const products = useStore((s) => s.products);
  const stored = useStore((s) => s.categories);

  const items = useMemo(
    () =>
      getAllCategories(products, stored)
        .slice(0, MAX_ITEMS)
        .map((category) => {
          const preset = presets.find((p) => sameCategory(p.category, category));
          const inCategory = products.filter((p) => sameCategory(p.category, category));
          return {
            category,
            title: category,
            description:
              preset?.description ??
              `${inCategory.length} producto${inCategory.length === 1 ? "" : "s"}`,
            icon: preset?.icon ?? Leaf,
            image: preset?.image ?? inCategory.find((p) => p.image)?.image ?? "",
          };
        }),
    [products, stored]
  );

  if (items.length === 0) return null;

  return (
    <section className="leaf-pattern">
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-6 md:py-20">
        <Reveal className="glass-panel mb-12 max-w-2xl rounded-2xl px-7 py-7">
          <p className="font-script text-2xl text-leaf">Categorías destacadas</p>
          <h2 className="font-display mt-1 text-4xl font-bold text-forest md:text-5xl">
            Elige tu camino de bienestar
          </h2>
          <p className="mt-4 text-lg text-ink/65">
            Explora nuestras líneas más pedidas, pensadas para el clima y ritmo de
            vida en La Paz.
          </p>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item, i) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.category} delay={i * 80} className="h-full">
                <Link
                  href={`/catalogo?categoria=${encodeURIComponent(item.category)}`}
                  className="group relative block h-full overflow-hidden rounded-2xl border border-white/45 transition hover:shadow-xl hover:shadow-forest/20"
                >
                  <div
                    className="absolute inset-0 bg-leaf bg-cover bg-center transition duration-500 group-hover:scale-110"
                    style={
                      item.image
                        ? { backgroundImage: `url(${JSON.stringify(item.image)})` }
                        : undefined
                    }
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/55 to-forest/10" />
                  <div className="relative flex min-h-[300px] flex-col justify-end p-6 text-white">
                    <span className="glass-panel mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full border-white/30 bg-leaf/70 text-white">
                      <Icon size={23} />
                    </span>
                    <h3 className="text-2xl font-semibold">{item.title}</h3>
                    <p className="text-stroke-thin mt-1.5 min-h-12 text-base text-white/80">
                      {item.description}
                    </p>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
