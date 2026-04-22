"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import {
  useCart,
  useOutfits,
  useWardrobe,
  useWishlist,
} from "@/lib/store";
import type { CatalogItem, Outfit, WardrobeItem } from "@/lib/types";
import { formatPrice, imageUrl, truncate } from "@/lib/utils";

export default function WishlistPage() {
  const wl = useWishlist();
  const cart = useCart();
  const { add: addOutfit } = useOutfits();
  const { items: wardrobe } = useWardrobe();
  const [catalogCache, setCatalogCache] = useState<Record<string, CatalogItem>>({});

  useEffect(() => {
    const ids = new Set<string>();
    for (const i of wl.items) if (i.source === "catalog") ids.add(i.id);
    for (const o of wl.outfits) for (const id of o.item_ids) ids.add(id);
    const missing = Array.from(ids).filter((id) => !catalogCache[id]);
    if (missing.length === 0) return;
    (async () => {
      try {
        const res = await fetch(`/api/catalog/batch?ids=${missing.join(",")}`);
        const j = (await res.json()) as { items: CatalogItem[] };
        const next = { ...catalogCache };
        for (const it of j.items ?? []) next[it.id] = it;
        setCatalogCache(next);
      } catch {
        /* ignore */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wl.items.length, wl.outfits.length]);

  const wardrobeById = new Map(wardrobe.map((w) => [w.id, w]));

  function moveToMyOutfits(wishlistId: string) {
    const o = wl.outfits.find((x) => x.wishlist_id === wishlistId);
    if (!o) return;
    const outfit: Outfit = {
      id: crypto.randomUUID().slice(0, 8),
      name: o.name,
      items: o.item_ids.map((id) => {
        const isWardrobe = wardrobeById.has(id);
        return {
          source: isWardrobe ? "wardrobe" : "catalog",
          id,
          category: isWardrobe ? wardrobeById.get(id)?.category ?? "other" : "other",
        };
      }),
      createdAt: new Date().toISOString(),
    };
    addOutfit(outfit);
    wl.removeOutfit(wishlistId);
  }

  const empty = wl.items.length === 0 && wl.outfits.length === 0;

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3">
        <p className="text-xs uppercase tracking-widest text-neutral-500">Wishlist</p>
        <h1 className="text-2xl font-semibold">Saved pieces</h1>
        <p className="text-xs text-neutral-500">Items and outfits you love but aren&rsquo;t ready to buy yet.</p>
      </header>

      {empty ? (
        <div className="card mt-6 flex flex-col items-center gap-3 p-8 text-center">
          <Heart className="h-7 w-7 text-neutral-400" />
          <p className="text-sm font-medium">Your wishlist is empty</p>
          <p className="text-xs text-neutral-500">
            Tap the heart on any catalog item to save it here.
          </p>
          <Link href="/catalog" className="btn btn-primary">
            Browse catalog
          </Link>
        </div>
      ) : (
        <>
          {wl.items.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold">Items · {wl.items.length}</h2>
              <ul className="grid grid-cols-2 gap-3">
                {wl.items.map((it) => (
                  <li key={`${it.source}-${it.id}`} className="card overflow-hidden">
                    <Link href={it.source === "catalog" ? `/catalog/${it.id}` : `/wardrobe/${it.id}`}>
                      <div className="relative aspect-[3/4] bg-neutral-50">
                        {it.source === "catalog" ? (
                          <Image src={imageUrl(it.id)} alt={it.title} fill unoptimized className="object-cover" />
                        ) : (
                          <ImageForWardrobe id={it.id} wardrobeById={wardrobeById} />
                        )}
                      </div>
                    </Link>
                    <div className="p-2">
                      <p className="truncate text-sm font-medium">{truncate(it.title, 34)}</p>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        {it.source === "catalog" && it.price ? formatPrice(it.price) : "From closet"}
                      </p>
                      <div className="mt-1 flex gap-1">
                        {it.source === "catalog" && (
                          <button
                            className="btn btn-outline flex-1 !py-1 text-[10px]"
                            onClick={() => {
                              // Build the cart entry directly from the wishlist record —
                              // the catalog cache may not have loaded yet.
                              cart.add({
                                source: "catalog",
                                id: it.id,
                                title: it.title,
                                price: it.price,
                                color: it.color,
                                condition: it.condition,
                                subcategory: catalogCache[it.id]?.subcategory,
                              });
                              // Atomic "move" — remove from wishlist after cart add.
                              wl.removeItem(it.id, "catalog");
                            }}
                          >
                            <ShoppingBag className="h-3 w-3" /> Move to cart
                          </button>
                        )}
                        <button
                          className="btn btn-ghost !px-2"
                          onClick={() => wl.removeItem(it.id, it.source)}
                          aria-label="Remove"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {wl.outfits.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-sm font-semibold">Outfits · {wl.outfits.length}</h2>
              <ul className="space-y-2">
                {wl.outfits.map((o) => (
                  <li key={o.wishlist_id} className="card p-3">
                    <div className="flex items-start justify-between">
                      <p className="text-sm font-semibold">{o.name}</p>
                      <button
                        className="btn btn-ghost !px-2"
                        onClick={() => wl.removeOutfit(o.wishlist_id)}
                        aria-label="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <ul className="mt-2 flex gap-2 overflow-x-auto">
                      {o.item_ids.map((id) => (
                        <li key={id} className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-neutral-50">
                          {catalogCache[id] ? (
                            <Image src={imageUrl(id)} alt="" fill unoptimized className="object-cover" />
                          ) : wardrobeById.has(id) ? (
                            <Image
                              src={wardrobeById.get(id)!.imagePath}
                              alt=""
                              fill
                              unoptimized={wardrobeById.get(id)!.imagePath.startsWith("data:")}
                              className="object-contain p-1"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center text-[10px] text-neutral-400">{id}</div>
                          )}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 flex gap-2">
                      <button
                        className="btn btn-primary flex-1 !py-1.5 text-xs"
                        onClick={() => moveToMyOutfits(o.wishlist_id)}
                      >
                        Save to My Outfits
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ImageForWardrobe({ id, wardrobeById }: { id: string; wardrobeById: Map<string, WardrobeItem> }) {
  const w = wardrobeById.get(id);
  if (!w) return <div className="grid h-full w-full place-items-center text-[11px] text-neutral-400">—</div>;
  return (
    <Image
      src={w.imagePath}
      alt={w.name ?? ""}
      fill
      unoptimized={w.imagePath.startsWith("data:")}
      className="object-contain p-2"
    />
  );
}
