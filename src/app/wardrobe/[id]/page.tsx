"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, MessageCircle, Save, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import {
  useCart,
  useOutfits,
  useProfile,
  useWardrobe,
  useWishlist,
} from "@/lib/store";
import type { CatalogItem, Outfit, WardrobeItem } from "@/lib/types";
import type { BundleItem, MatchResult } from "@/lib/matching";
import { CatalogItemCard, WardrobeItemCard } from "@/components/ui/ItemCard";
import { formatPrice, truncate } from "@/lib/utils";

export default function WardrobeDetailPage() {
  const params = useParams<{ id: string }>();
  const { items: wardrobe, remove } = useWardrobe();
  const { add: addOutfit } = useOutfits();
  const cart = useCart();
  const wl = useWishlist();
  const { profile } = useProfile();

  const seed = wardrobe.find((x) => x.id === params.id);

  const [tab, setTab] = useState<"match" | "bundle">("match");
  const [scope, setScope] = useState<"catalog" | "wardrobe">("catalog");
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [bundle, setBundle] = useState<BundleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [outfitName, setOutfitName] = useState("");
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    if (!seed) return;
    (async () => {
      setLoading(true);
      setMatches([]);
      setBundle([]);
      try {
        const res = await fetch("/api/match/wardrobe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            seed,
            wardrobe,
            mode: tab,
            scope,
            n: tab === "bundle" ? 4 : 6,
            profileGender: profile.gender,
          }),
        });
        const j = await res.json();
        if (tab === "bundle") setBundle(j.bundle ?? []);
        else setMatches(j.matches ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, [seed?.id, tab, scope, wardrobe.length, profile.gender]); // eslint-disable-line react-hooks/exhaustive-deps

  const bundleTotal = useMemo(
    () => bundle.filter((b) => !b.is_seed).reduce((acc, x) => acc + (x.price ?? 0), 0),
    [bundle]
  );

  if (!seed) {
    return (
      <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
        <Link href="/wardrobe" className="btn btn-ghost -ml-2 !py-1.5 text-sm">
          <ArrowLeft className="h-4 w-4" /> Back to closet
        </Link>
        <p className="mt-8 text-sm text-neutral-500">
          That wardrobe item was removed or not found.
        </p>
      </div>
    );
  }

  function saveBundleAsOutfit() {
    if (bundle.length < 2) return;
    const name = outfitName.trim() || `${seed?.name ?? "Outfit"} · ${tab === "bundle" ? "bundle" : "match"}`;
    const outfit: Outfit = {
      id: crypto.randomUUID().slice(0, 8),
      name,
      items: bundle.map((b) => ({ source: b._source, id: b.id, category: b.articleType || "other" })),
      createdAt: new Date().toISOString(),
    };
    addOutfit(outfit);
    setSaveMsg("Saved to My Outfits");
    setTimeout(() => setSaveMsg(""), 2500);
  }

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <Link href="/wardrobe" className="btn btn-ghost -ml-2 !py-1.5 text-sm">
        <ArrowLeft className="h-4 w-4" /> Back to closet
      </Link>

      <article className="mt-3 card overflow-hidden">
        <div className="relative aspect-[4/5] bg-neutral-50">
          <Image
            src={seed.imagePath}
            alt={seed.name ?? seed.category}
            fill
            unoptimized={seed.imagePath.startsWith("data:")}
            className="object-contain p-4"
          />
          <span className="pill absolute left-3 top-3 bg-white/90">In your closet</span>
        </div>
        <div className="p-3">
          <h1 className="text-lg font-semibold leading-snug">{seed.name ?? seed.category}</h1>
          <div className="mt-2 flex flex-wrap gap-1">
            {[seed.category, seed.color, seed.material, seed.pattern, seed.formality, seed.gender, seed.season, seed.occasion]
              .filter(Boolean)
              .map((t) => (
                <span key={String(t)} className="pill-muted">{String(t)}</span>
              ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Link
              href={`/assistant?seed=wardrobe:${seed.id}`}
              className="btn btn-primary flex-1"
            >
              <MessageCircle className="h-4 w-4" /> Style with AI
            </Link>
            <Link
              href={`/tryon?source=wardrobe&id=${seed.id}`}
              className="btn btn-outline"
              aria-label="Try on"
            >
              <Sparkles className="h-4 w-4" />
            </Link>
            <button
              onClick={() => {
                if (window.confirm("Delete this garment?")) {
                  remove(seed.id);
                }
              }}
              className="btn btn-outline"
              aria-label="Delete"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </article>

      <div className="mt-4 flex gap-1 rounded-full bg-neutral-100 p-1 text-xs">
        <TabButton active={tab === "match"} onClick={() => setTab("match")}>
          ✨ Match with
        </TabButton>
        <TabButton active={tab === "bundle"} onClick={() => setTab("bundle")}>
          👗 Build outfit
        </TabButton>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <p className="text-xs text-neutral-500">
          Sourced from: <span className="font-medium text-neutral-800">{scope === "catalog" ? "the Vinted catalog" : "your wardrobe"}</span>
        </p>
        <div className="flex gap-1 rounded-full bg-white p-1 text-[11px] ring-1 ring-neutral-200">
          <SourceButton active={scope === "catalog"} onClick={() => setScope("catalog")}>
            Catalog
          </SourceButton>
          <SourceButton active={scope === "wardrobe"} onClick={() => setScope("wardrobe")}>
            My wardrobe
          </SourceButton>
        </div>
      </div>

      {tab === "match" && (
        <section className="mt-3">
          {loading ? (
            <GridSkeleton />
          ) : matches.length === 0 ? (
            <p className="mt-6 text-center text-sm text-neutral-500">
              {scope === "wardrobe"
                ? "No matching garments in your wardrobe — try adding more pieces."
                : "No catalog matches found."}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {matches.map((m) =>
                m._source === "catalog" ? (
                  <li key={m.id}>
                    <CatalogItemCard item={matchToCatalog(m)} explanation={m.explanation} />
                  </li>
                ) : (
                  <li key={m.id}>
                    <WardrobeItemCard
                      item={matchToWardrobe(m, wardrobe)}
                      showActions={false}
                      explanation={m.explanation}
                    />
                  </li>
                )
              )}
            </ul>
          )}
        </section>
      )}

      {tab === "bundle" && (
        <section className="mt-3 space-y-3">
          <div className="card p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
                Outfit total {scope === "wardrobe" ? "(from your closet)" : ""}
              </span>
              <span className="text-lg font-semibold text-brand-700">
                {scope === "wardrobe" ? "Owned" : formatPrice(bundleTotal)}
              </span>
            </div>
          </div>
          {loading ? (
            <GridSkeleton />
          ) : bundle.length === 0 ? (
            <p className="mt-4 text-center text-sm text-neutral-500">
              {scope === "wardrobe" ? "Not enough wardrobe variety yet for a bundle." : "No bundle available."}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {bundle.map((b) => (
                <li key={`${b._source}-${b.id}`} className={b.is_seed ? "card overflow-hidden ring-2 ring-brand-500" : "card overflow-hidden"}>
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
                      {b.is_seed ? " · yours" : ""}
                    </span>
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium">{truncate(b.name, 34)}</p>
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      {b.is_seed
                        ? "Owned"
                        : b._source === "wardrobe"
                        ? "From your closet"
                        : b.price
                        ? formatPrice(b.price)
                        : "—"}
                    </p>
                    {!b.is_seed && b._source === "catalog" && (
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

          {bundle.length > 0 && (
            <div className="card p-3">
              <label className="text-xs text-neutral-600">Name this outfit</label>
              <input
                value={outfitName}
                onChange={(e) => setOutfitName(e.target.value)}
                placeholder={`${seed.name ?? seed.category} look`}
                className="input mt-1"
              />
              <div className="mt-2 flex gap-2">
                <button className="btn btn-primary flex-1" onClick={saveBundleAsOutfit}>
                  <Save className="h-4 w-4" /> Save outfit
                </button>
                {scope === "catalog" && (
                  <button
                    className="btn btn-outline"
                    onClick={() =>
                      cart.addMany(
                        bundle
                          .filter((b) => !b.is_seed && b._source === "catalog")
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
                    <ShoppingBag className="h-4 w-4" /> Add to cart
                  </button>
                )}
              </div>
              {saveMsg && <p className="mt-2 text-xs text-brand-700">{saveMsg}</p>}
            </div>
          )}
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

function SourceButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-full px-3 py-0.5 transition " +
        (active ? "bg-brand-600 text-white" : "text-neutral-600")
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

function matchToCatalog(m: MatchResult): CatalogItem {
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
  };
}

function matchToWardrobe(m: MatchResult, wardrobe: WardrobeItem[]): WardrobeItem {
  return (
    wardrobe.find((w) => w.id === m.id) ?? {
      id: m.id,
      name: m.name,
      category: m.articleType ?? "other",
      color: m.color,
      imagePath: m.image_path,
      createdAt: new Date().toISOString(),
    }
  );
}
