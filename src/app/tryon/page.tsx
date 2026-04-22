"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Heart,
  Info,
  RefreshCcw,
  Sparkles,
  ShoppingBag,
  Upload,
  X,
} from "lucide-react";
import {
  cartItemFromCatalog,
  useCart,
  useWardrobe,
  useWishlist,
} from "@/lib/store";
import { formatPrice, imageUrl, truncate } from "@/lib/utils";
import type { CatalogItem, WardrobeItem } from "@/lib/types";

const SELFIE_KEY = "voma3:selfie";
// Diffusion try-on models internally resize the person image to ~768×1024.
// Sending larger doesn't improve output — it just adds upload overhead and
// Fal-side decode time. We always downscale to 768-px long edge + JPEG q0.85
// before sending.
const SELFIE_TARGET_LONG_EDGE = 768;

type TryOnSeed =
  | { kind: "wardrobe"; item: WardrobeItem }
  | { kind: "catalog"; item: CatalogItem }
  | null;

export default function TryOnPage() {
  return (
    <Suspense fallback={null}>
      <TryOnInner />
    </Suspense>
  );
}

function TryOnInner() {
  const { items: wardrobe } = useWardrobe();
  const cart = useCart();
  const wl = useWishlist();
  const searchParams = useSearchParams();

  const [selfie, setSelfie] = useState<string | null>(null);
  const [seed, setSeed] = useState<TryOnSeed>(null);
  const [catalogCache, setCatalogCache] = useState<Record<string, CatalogItem>>({});
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Load persisted selfie
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SELFIE_KEY);
      if (saved) setSelfie(saved);
    } catch {
      /* ignore */
    }
  }, []);

  // Read seed from query string
  useEffect(() => {
    const source = searchParams?.get("source");
    const id = searchParams?.get("id");
    if (!source || !id) return;
    if (source === "wardrobe") {
      const w = wardrobe.find((x) => x.id === id);
      if (w) setSeed({ kind: "wardrobe", item: w });
    } else if (source === "catalog") {
      (async () => {
        if (catalogCache[id]) {
          setSeed({ kind: "catalog", item: catalogCache[id] });
          return;
        }
        const res = await fetch(`/api/catalog/batch?ids=${id}`);
        const j = (await res.json()) as { items: CatalogItem[] };
        const c = j.items?.[0];
        if (c) {
          setCatalogCache((prev) => ({ ...prev, [c.id]: c }));
          setSeed({ kind: "catalog", item: c });
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, wardrobe.length]);

  const wardrobeOptions = useMemo(
    () => wardrobe.filter((x) => ["top", "bottom", "outerwear", "dress"].includes(x.category)),
    [wardrobe]
  );

  async function handleSelfie(file: File) {
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      // Always normalize to 768-px long edge + JPEG q0.85 — saves ~300-800 ms
      // upload + avoids wasted Fal-side preprocessing.
      const final = await downscaleImage(dataUrl, SELFIE_TARGET_LONG_EDGE);
      setSelfie(final);
      try {
        window.localStorage.setItem(SELFIE_KEY, final);
      } catch {
        /* quota — selfie will just not persist */
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function clearSelfie() {
    setSelfie(null);
    try {
      window.localStorage.removeItem(SELFIE_KEY);
    } catch {
      /* ignore */
    }
  }

  const garmentCategory = useCallback((): "tops" | "bottoms" | "one-pieces" => {
    // Maps our internal wardrobe/catalog categories to FASHN v1.6's
    // three-category taxonomy. Outerwear is treated as a top; dresses and
    // jumpsuits become one-pieces.
    const cat = seed?.kind === "wardrobe" ? seed.item.category : mapCatalogCategory(seed?.item as CatalogItem | null);
    if (cat === "bottom") return "bottoms";
    if (cat === "dress" || cat === "Dresses") return "one-pieces";
    return "tops";
  }, [seed]);

  async function runTryOn() {
    if (!selfie || !seed) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setNote("");
    try {
      // Resolve the garment image to something Fal.ai can fetch.
      // - Catalog items: use the public Cloudinary URL directly.
      // - Wardrobe items: the local /wardrobe/xyz.png isn't reachable
      //   from Fal — fetch it ourselves and convert to a base64 data URL.
      let garmentImage: string;
      if (seed.kind === "catalog") {
        // Cloudinary serves the image publicly at ~1024px; Fal can fetch it directly.
        garmentImage = imageUrl(seed.item.id);
      } else {
        const res = await fetch(seed.item.imagePath);
        if (!res.ok) throw new Error("could not read wardrobe image");
        const blob = await res.blob();
        const raw = await blobToDataUrl(blob);
        garmentImage = await downscaleImage(raw, SELFIE_TARGET_LONG_EDGE);
      }

      const description =
        seed.kind === "wardrobe"
          ? `${seed.item.color ?? ""} ${seed.item.name ?? seed.item.category}`.trim()
          : `${seed.item.color ?? ""} ${seed.item.title}`.trim();

      const res = await fetch("/api/tryon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personImage: selfie,
          garmentImage,
          garmentDescription: description,
          category: garmentCategory(),
        }),
      });
      const json = (await res.json()) as {
        url?: string;
        error?: string;
        message?: string;
      };
      if (!res.ok || !json.url) {
        setError(json.message ?? json.error ?? `Try-on failed (HTTP ${res.status}).`);
        return;
      }
      setResult(json.url);
      setNote("Image generated with FASHN v1.6 on Fal.ai — preview only, not a real photo.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const seedTitle = seed
    ? seed.kind === "wardrobe"
      ? seed.item.name ?? seed.item.category
      : seed.item.title
    : null;

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3">
        <p className="text-xs uppercase tracking-widest text-neutral-500">Try-on</p>
        <h1 className="text-2xl font-semibold">Virtual try-on</h1>
        <p className="text-xs text-neutral-500">
          See any closet or catalog piece on a selfie. Your photo stays on this device.
        </p>
      </header>

      {seed && (
        <div className="card mb-3 flex items-center gap-3 p-3">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-neutral-50">
            {seed.kind === "wardrobe" ? (
              <Image
                src={seed.item.imagePath}
                alt={seed.item.name ?? ""}
                fill
                unoptimized={seed.item.imagePath.startsWith("data:")}
                className="object-contain p-1"
              />
            ) : (
              <Image src={imageUrl(seed.item.id)} alt={seed.item.title} fill unoptimized className="object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-widest text-brand-700">
              {seed.kind === "wardrobe" ? "From your closet" : "Catalog preview"}
            </p>
            <p className="truncate text-sm font-semibold">{truncate(seedTitle ?? "", 40)}</p>
            {seed.kind === "catalog" && seed.item.price && (
              <p className="text-[11px] text-neutral-500">{formatPrice(seed.item.price)}</p>
            )}
          </div>
          <button
            className="btn btn-ghost !px-2"
            onClick={() => setSeed(null)}
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Selfie */}
      <section className="card p-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Your photo</p>
          {selfie && (
            <button className="btn btn-ghost !py-1 text-xs" onClick={clearSelfie} aria-label="Remove photo">
              <RefreshCcw className="h-3.5 w-3.5" /> Change
            </button>
          )}
        </div>
        <p className="mt-1 flex items-start gap-1.5 rounded-lg bg-brand-50/70 px-2.5 py-1.5 text-[11px] leading-snug text-brand-800 ring-1 ring-inset ring-brand-100">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            For best results, use a full-body photo. At minimum, the body area of the garment must be
            visible — your torso to try on a top, legs for bottoms.
          </span>
        </p>
        <div className="mt-2 flex items-center gap-3">
          <div className="relative h-36 w-28 shrink-0 overflow-hidden rounded-2xl bg-neutral-50">
            {selfie ? (
              <Image src={selfie} alt="you" fill className="object-cover" unoptimized />
            ) : (
              <div className="grid h-full w-full place-items-center text-[11px] text-neutral-400">No photo</div>
            )}
          </div>
          <div className="flex-1 text-xs text-neutral-600">
            {selfie ? (
              <p>Photo saved locally. Reused for every try-on until you tap Change.</p>
            ) : (
              <p>Upload a clear, front-facing selfie. Best results with good lighting and a plain background.</p>
            )}
            {!selfie && (
              <button className="btn btn-primary mt-2" onClick={() => inputRef.current?.click()}>
                <Upload className="h-4 w-4" /> Upload selfie
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleSelfie(f);
              }}
            />
          </div>
        </div>
      </section>

      {/* Garment picker (only if no seed from query string) */}
      {!seed && (
        <section className="card mt-3 p-3">
          <p className="text-sm font-semibold">Pick a garment</p>
          {wardrobeOptions.length === 0 ? (
            <p className="mt-1 text-xs text-neutral-500">
              Add tops, bottoms or dresses to your closet first — or pick a piece from the{" "}
              <Link href="/catalog" className="text-brand-700 underline">
                catalog
              </Link>{" "}
              and tap Try-on on its detail page.
            </p>
          ) : (
            <ul className="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Garment">
              {wardrobeOptions.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={false}
                    onClick={() => setSeed({ kind: "wardrobe", item: g })}
                    className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-neutral-50 ring-1 ring-transparent transition hover:ring-neutral-300"
                  >
                    <Image
                      src={g.imagePath}
                      alt={g.name ?? ""}
                      fill
                      unoptimized={g.imagePath.startsWith("data:")}
                      className="object-contain p-1"
                    />
                    <span className="pill absolute bottom-1 left-1 bg-white/90 text-[9px]">{g.category}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <button
        type="button"
        className="btn btn-primary mt-4 w-full"
        onClick={runTryOn}
        disabled={!selfie || !seed || loading}
      >
        <Sparkles className="h-4 w-4" /> {loading ? "Compositing (20-45s)…" : "Run try-on"}
      </button>

      {error && (
        <div className="card mt-3 flex items-start gap-2 p-3 text-xs text-amber-800">
          <Info className="mt-0.5 h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="mt-4 space-y-3">
          <div className="card overflow-hidden">
            <div className="relative aspect-[3/4] w-full bg-neutral-50">
              <Image src={result} alt="try-on result" fill unoptimized className="object-contain" />
            </div>
          </div>
          <p className="text-[11px] text-neutral-500">{note}</p>
          {seed?.kind === "catalog" && (
            <div className="flex gap-2">
              <button
                className="btn btn-primary flex-1"
                onClick={() => cart.add(cartItemFromCatalog(seed.item))}
              >
                <ShoppingBag className="h-4 w-4" /> Add to cart
              </button>
              <button
                className="btn btn-outline flex-1"
                onClick={() =>
                  wl.addItem({
                    source: "catalog",
                    id: seed.item.id,
                    title: seed.item.title,
                    price: seed.item.price,
                    color: seed.item.color,
                    condition: seed.item.condition,
                  })
                }
              >
                <Heart className="h-4 w-4" /> Wishlist
              </button>
            </div>
          )}
          <button
            className="btn btn-outline w-full"
            onClick={() => {
              setResult(null);
              setSeed(null);
            }}
          >
            <ArrowLeft className="h-4 w-4" /> Try another item
          </button>
        </div>
      )}
    </div>
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not convert blob"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

async function downscaleImage(dataUrl: string, maxDim: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onerror = () => reject(new Error("Bad image"));
    img.onload = () => {
      const { width, height } = img;
      const scale = Math.min(1, maxDim / Math.max(width, height));
      const w = Math.round(width * scale);
      const h = Math.round(height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas not available"));
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.src = dataUrl;
  });
}

function mapCatalogCategory(c: CatalogItem | null): string {
  if (!c) return "tops";
  const a = (c.articleType ?? "").toLowerCase();
  if (a.includes("jeans") || a.includes("trousers") || a.includes("shorts") || a.includes("skirt")) return "bottom";
  if (a.includes("dress")) return "dress";
  return "top";
}
