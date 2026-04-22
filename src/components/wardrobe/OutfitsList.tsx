"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import {
  cartItemFromCatalog,
  useCart,
  useOutfits,
  useWardrobe,
} from "@/lib/store";
import type { CatalogItem, Outfit, WardrobeItem } from "@/lib/types";
import { formatPrice, imageUrl, truncate } from "@/lib/utils";

export function OutfitsList() {
  const { outfits, remove } = useOutfits();
  const { items: wardrobe } = useWardrobe();
  const cart = useCart();
  const wardrobeById = new Map(wardrobe.map((x) => [x.id, x]));
  const [catalogCache, setCatalogCache] = useState<Record<string, CatalogItem>>({});

  // Batch-resolve any catalog ids referenced across all outfits.
  useEffect(() => {
    const missing = new Set<string>();
    for (const o of outfits) {
      for (const it of o.items) {
        if (it.source === "catalog" && !catalogCache[it.id]) missing.add(it.id);
      }
    }
    if (missing.size === 0) return;
    (async () => {
      try {
        const res = await fetch(`/api/catalog/batch?ids=${Array.from(missing).join(",")}`);
        const j = (await res.json()) as { items: CatalogItem[] };
        const next = { ...catalogCache };
        for (const it of j.items ?? []) next[it.id] = it;
        setCatalogCache(next);
      } catch {
        /* ignore */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outfits.length]);

  if (outfits.length === 0) {
    return (
      <div className="card mt-6 flex flex-col items-center gap-3 p-8 text-center">
        <Sparkles className="h-7 w-7 text-neutral-400" />
        <p className="text-sm font-medium">No outfits yet</p>
        <p className="text-xs text-neutral-500">
          Build one from a wardrobe item, ask the stylist to create one, or explore the catalog.
        </p>
        <div className="mt-2 flex gap-2">
          <Link href="/wardrobe" className="btn btn-primary">
            <Plus className="h-4 w-4" /> From closet
          </Link>
          <Link href="/assistant" className="btn btn-outline">
            Ask stylist
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {outfits.map((o) => (
        <OutfitCard
          key={o.id}
          outfit={o}
          wardrobeById={wardrobeById}
          catalogCache={catalogCache}
          onDelete={() => remove(o.id)}
          onCartAll={() =>
            cart.addMany(
              o.items
                .filter((it) => it.source === "catalog")
                .map((it) => catalogCache[it.id])
                .filter((x): x is CatalogItem => Boolean(x))
                .map(cartItemFromCatalog)
            )
          }
        />
      ))}
    </ul>
  );
}

function OutfitCard({
  outfit,
  wardrobeById,
  catalogCache,
  onDelete,
  onCartAll,
}: {
  outfit: Outfit;
  wardrobeById: Map<string, WardrobeItem>;
  catalogCache: Record<string, CatalogItem>;
  onDelete: () => void;
  onCartAll: () => void;
}) {
  const hasCatalog = outfit.items.some((it) => it.source === "catalog");
  const totalCatalogPrice = outfit.items
    .filter((it) => it.source === "catalog")
    .map((it) => catalogCache[it.id]?.price ?? 0)
    .reduce((a, b) => a + b, 0);

  return (
    <li className="card p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{outfit.name}</p>
          <p className="text-[11px] text-neutral-500">
            {new Date(outfit.createdAt).toLocaleDateString()}
            {outfit.notes ? ` · ${outfit.notes}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {outfit.score && <span className="pill">Score {outfit.score.total}</span>}
          <button className="btn btn-ghost !px-2" onClick={onDelete} aria-label="Delete">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {outfit.items.map((it) => {
          const w = it.source === "wardrobe" ? wardrobeById.get(it.id) : null;
          const c = it.source === "catalog" ? catalogCache[it.id] : null;
          const href = it.source === "wardrobe" ? `/wardrobe/${it.id}` : `/catalog/${it.id}`;
          return (
            <li
              key={`${it.source}-${it.id}`}
              className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-neutral-50"
            >
              <Link href={href}>
                {w?.imagePath ? (
                  <Image
                    src={w.imagePath}
                    alt={w.name ?? ""}
                    fill
                    className="object-contain p-1"
                    unoptimized={w.imagePath.startsWith("data:")}
                  />
                ) : c ? (
                  <Image
                    src={imageUrl(c.id)}
                    alt={c.title}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-[10px] text-neutral-400">
                    {it.source}
                  </div>
                )}
                <span className="pill absolute bottom-1 left-1 bg-white/90 text-[9px]">
                  {it.source === "catalog" && c?.price ? formatPrice(c.price) : it.source === "wardrobe" ? "Yours" : "…"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {hasCatalog && totalCatalogPrice > 0 && (
          <span className="text-[11px] font-medium text-brand-700">
            Items to buy: {formatPrice(totalCatalogPrice)}
          </span>
        )}
        {hasCatalog && (
          <button className="btn btn-outline ml-auto !py-1.5 text-[11px]" onClick={onCartAll}>
            <ShoppingBag className="h-3.5 w-3.5" /> Add catalog items to cart
          </button>
        )}
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-neutral-500">Items</summary>
        <ul className="mt-1 space-y-1 text-[11px] text-neutral-700">
          {outfit.items.map((it) => {
            const label =
              it.source === "wardrobe"
                ? (wardrobeById.get(it.id)?.name ?? it.id)
                : (catalogCache[it.id]?.title ?? it.id);
            return (
              <li key={`det-${it.source}-${it.id}`} className="flex items-center justify-between gap-2">
                <span>• {truncate(label, 44)}</span>
                <span className="pill-muted text-[10px]">
                  {it.source === "wardrobe" ? "wardrobe" : "catalog"}
                </span>
              </li>
            );
          })}
        </ul>
      </details>
    </li>
  );
}
