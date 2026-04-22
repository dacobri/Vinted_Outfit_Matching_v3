"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Heart, HeartOff, MessageCircle, ShoppingBag, Sparkles, Store } from "lucide-react";
import { cartItemFromCatalog, useCart, useProfile, useWishlist } from "@/lib/store";
import { formatPrice, imageUrl, truncate } from "@/lib/utils";
import type { CatalogItem } from "@/lib/types";
import { CatalogItemCard } from "@/components/ui/ItemCard";
import type { BundleItem, MatchResult } from "@/lib/matching";

export default function CatalogDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const cart = useCart();
  const wl = useWishlist();
  const { profile } = useProfile();
  const [seed, setSeed] = useState<CatalogItem | null>(null);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [bundle, setBundle] = useState<BundleItem[]>([]);
  const [tab, setTab] = useState<"match" | "bundle">("match");
  const [loadingMatch, setLoadingMatch] = useState(true);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const wishlisted = seed ? wl.isWishlisted(seed.id, "catalog") : false;

  useEffect(() => {
    (async () => {
      setLoadingMatch(true);
      try {
        const qs = new URLSearchParams({ mode: "match", n: "6" });
        if (profile.gender) qs.set("profileGender", profile.gender);
        const res = await fetch(`/api/match/catalog/${id}?${qs.toString()}`);
        const j = (await res.json()) as { seed?: CatalogItem; matches?: MatchResult[] };
        if (j.seed) setSeed(j.seed);
        setMatches(j.matches ?? []);
      } finally {
        setLoadingMatch(false);
      }
    })();
  }, [id, profile.gender]);

  useEffect(() => {
    if (tab !== "bundle" || bundle.length > 0) return;
    (async () => {
      setLoadingBundle(true);
      try {
        const qs = new URLSearchParams({ mode: "bundle", n: "4" });
        if (profile.gender) qs.set("profileGender", profile.gender);
        const res = await fetch(`/api/match/catalog/${id}?${qs.toString()}`);
        const j = (await res.json()) as { bundle?: BundleItem[] };
        setBundle(j.bundle ?? []);
      } finally {
        setLoadingBundle(false);
      }
    })();
  }, [tab, id, bundle.length, profile.gender]);

  const bundleTotal = useMemo(() => bundle.reduce((acc, x) => acc + (x.price ?? 0), 0), [bundle]);
  const sameSellerCount = useMemo(() => {
    if (!seed?.seller) return 0;
    return bundle.filter((x) => x.seller && x.seller === seed.seller && !x.is_seed).length;
  }, [bundle, seed]);

  if (!seed && !loadingMatch) {
    return (
      <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
        <Link href="/catalog" className="btn btn-ghost -ml-2 !py-1.5 text-sm">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <p className="mt-8 text-sm text-neutral-500">Item not found.</p>
      </div>
    );
  }

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <Link href="/catalog" className="btn btn-ghost -ml-2 !py-1.5 text-sm">
        <ArrowLeft className="h-4 w-4" /> Back to catalog
      </Link>

      {seed && (
        <article className="mt-3 card overflow-hidden">
          <div className="relative aspect-[4/5] bg-neutral-50">
            <Image src={imageUrl(seed.id)} alt={seed.title} fill unoptimized className="object-cover" />
            {seed.condition && (
              <span className="pill absolute left-3 top-3 bg-white/90 text-[11px]">{seed.condition}</span>
            )}
          </div>
          <div className="p-3">
            <h1 className="text-lg font-semibold leading-snug">{seed.title}</h1>
            <p className="mt-1 text-2xl font-semibold text-brand-700">
              {seed.price ? formatPrice(seed.price) : "—"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {[seed.subcategory, seed.articleType, seed.gender, seed.color, seed.usage, seed.season]
                .filter(Boolean)
                .map((t) => (
                  <span key={t} className="pill-muted">{t}</span>
                ))}
            </div>
            {seed.seller && (
              <p className="mt-2 flex items-center gap-1 text-xs text-neutral-500">
                <Store className="h-3.5 w-3.5" /> Seller {seed.seller}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => cart.add(cartItemFromCatalog(seed))}
                className="btn btn-primary flex-1"
              >
                <ShoppingBag className="h-4 w-4" /> Add to cart
              </button>
              <button
                onClick={() => {
                  if (wishlisted) wl.removeItem(seed.id, "catalog");
                  else
                    wl.addItem({
                      source: "catalog",
                      id: seed.id,
                      title: seed.title,
                      price: seed.price,
                      color: seed.color,
                      condition: seed.condition,
                    });
                }}
                className={"btn " + (wishlisted ? "btn-outline" : "btn-outline")}
              >
                {wishlisted ? <HeartOff className="h-4 w-4" /> : <Heart className="h-4 w-4" />}
              </button>
              <Link
                href={`/assistant?seed=catalog:${seed.id}`}
                className="btn btn-outline"
                aria-label="Ask stylist"
              >
                <MessageCircle className="h-4 w-4" />
              </Link>
            </div>
            <Link
              href={`/tryon?source=catalog&id=${seed.id}`}
              className="btn btn-outline mt-2 w-full !py-2 text-xs"
            >
              <Sparkles className="h-4 w-4" /> Try this on me
            </Link>
          </div>
        </article>
      )}

      <div className="mt-4 flex gap-1 rounded-full bg-neutral-100 p-1 text-xs">
        <TabButton active={tab === "match"} onClick={() => setTab("match")}>
          ✨ Match with
        </TabButton>
        <TabButton active={tab === "bundle"} onClick={() => setTab("bundle")}>
          👗 Build outfit
        </TabButton>
      </div>

      {tab === "match" && (
        <section className="mt-3">
          <p className="mb-1 text-xs text-neutral-500">
            Items that go well with this — colour harmony, occasion, style compatibility.
          </p>
          {loadingMatch ? (
            <GridSkeleton />
          ) : matches.length === 0 ? (
            <p className="mt-6 text-center text-sm text-neutral-500">No matches for this item.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {matches.map((m) => (
                <li key={m.id}>
                  <CatalogItemCard
                    item={matchToCatalog(m, seed?.seller)}
                    explanation={m.explanation}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "bundle" && (
        <section className="mt-3 space-y-3">
          <p className="text-xs text-neutral-500">
            A complete outfit built around this item — one piece per role.
          </p>
          <div className="card p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
                Outfit total
              </span>
              <span className="text-lg font-semibold text-brand-700">{formatPrice(bundleTotal)}</span>
            </div>
            {sameSellerCount > 0 && seed?.seller && (
              <p className="mt-1 text-[11px] text-brand-700">
                📦 {sameSellerCount} extra item{sameSellerCount === 1 ? "" : "s"} from{" "}
                <span className="font-medium">{seed.seller}</span> — bundle &amp; save on shipping!
              </p>
            )}
          </div>
          {loadingBundle ? (
            <GridSkeleton />
          ) : bundle.length === 0 ? (
            <p className="mt-4 text-center text-sm text-neutral-500">No bundle available.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {bundle.map((b) => (
                <li key={b.id} className={b.is_seed ? "card overflow-hidden ring-2 ring-brand-500" : "card overflow-hidden"}>
                  <div className="relative aspect-[3/4] bg-neutral-50">
                    {b.image_path && (
                      <Image
                        src={b.image_path}
                        alt={b.name}
                        fill
                        unoptimized
                        className="object-contain p-1"
                      />
                    )}
                    <span className="pill absolute left-1 top-1 text-[10px]">
                      {b.role}
                      {b.is_seed ? " · seed" : ""}
                    </span>
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium">{truncate(b.name, 34)}</p>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      {b.is_seed ? "This item" : b.price ? formatPrice(b.price) : "—"}
                    </p>
                    {!b.is_seed && (
                      <div className="mt-1 flex gap-1">
                        <button
                          className="btn btn-outline flex-1 !py-1 text-[10px]"
                          onClick={() =>
                            cart.add({
                              source: "catalog",
                              id: b.id,
                              title: b.name,
                              price: b.price,
                              color: b.color,
                              condition: b.condition,
                            })
                          }
                        >
                          Cart
                        </button>
                        <button
                          className="btn btn-outline flex-1 !py-1 text-[10px]"
                          onClick={() =>
                            wl.addItem({
                              source: "catalog",
                              id: b.id,
                              title: b.name,
                              price: b.price,
                              color: b.color,
                              condition: b.condition,
                            })
                          }
                        >
                          Save
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button
            className="btn btn-primary w-full"
            disabled={bundle.length === 0}
            onClick={() =>
              cart.addMany(
                bundle
                  .filter((b) => !b.is_seed)
                  .map((b) => ({
                    source: "catalog" as const,
                    id: b.id,
                    title: b.name,
                    price: b.price,
                    color: b.color,
                    condition: b.condition,
                  }))
              )
            }
          >
            <ShoppingBag className="h-4 w-4" /> Add full outfit to cart
          </button>
        </section>
      )}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex-1 rounded-full px-3 py-1.5 font-medium transition " +
        (active ? "bg-white text-brand-700 shadow-sm" : "text-neutral-600 hover:text-neutral-900")
      }
    >
      {children}
    </button>
  );
}

function GridSkeleton() {
  return (
    <ul className="mt-3 grid grid-cols-2 gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="card animate-pulse overflow-hidden">
          <div className="aspect-[3/4] bg-neutral-100" />
          <div className="h-14 bg-neutral-50" />
        </li>
      ))}
    </ul>
  );
}

function matchToCatalog(m: MatchResult, seedSeller?: string): CatalogItem {
  return {
    id: m.id,
    title: m.name,
    brand: m.seller,
    seller: m.seller,
    price: m.price,
    color: m.color,
    condition: m.condition,
    subcategory: m.subCategory,
    articleType: m.articleType,
    description: seedSeller && m.seller === seedSeller ? "Same seller" : undefined,
  };
}
