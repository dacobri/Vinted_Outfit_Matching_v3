import { NextResponse } from "next/server";
import { searchCatalog } from "@/lib/catalog";
import { semanticSearch } from "@/lib/embeddings";
import type { CatalogItem } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const mode = url.searchParams.get("mode") ?? "semantic";
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 48), 96);
  const gender = url.searchParams.get("gender") ?? ""; // Men | Women | Unisex | ""
  const seasons = (url.searchParams.get("seasons") ?? "").split(",").filter(Boolean);
  const minPrice = numberOrUndef(url.searchParams.get("minPrice"));
  const maxPrice = numberOrUndef(url.searchParams.get("maxPrice"));
  const sort = url.searchParams.get("sort") ?? "relevance"; // relevance | price_asc | price_desc

  // Request extra items up-front so the filter step still yields a useful
  // number of results.
  const overFetch = limit * 4;
  let items: CatalogItem[] = [];
  let effectiveMode = mode;
  try {
    items =
      mode === "keyword"
        ? searchCatalog(q, overFetch)
        : await semanticSearch(q || "fashion", overFetch);
  } catch {
    items = searchCatalog(q, overFetch);
    effectiveMode = "keyword_fallback";
  }

  const genderAllow = gender ? genderAllowlist(gender) : null;
  const seasonSet = new Set(seasons);

  const filtered = items.filter((it) => {
    if (genderAllow && it.gender && !genderAllow.has(it.gender)) return false;
    if (seasonSet.size > 0 && it.season && !seasonSet.has(it.season)) return false;
    if (minPrice !== undefined && (it.price ?? 0) < minPrice) return false;
    if (maxPrice !== undefined && (it.price ?? 0) > maxPrice) return false;
    return true;
  });

  if (sort === "price_asc") filtered.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  else if (sort === "price_desc") filtered.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));

  return NextResponse.json({ items: filtered.slice(0, limit), mode: effectiveMode, query: q, total: filtered.length });
}

function numberOrUndef(v: string | null): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function genderAllowlist(g: string): Set<string> {
  if (g === "Men") return new Set(["Men", "Unisex", "Boys"]);
  if (g === "Women") return new Set(["Women", "Unisex", "Girls"]);
  if (g === "Unisex") return new Set(["Men", "Women", "Unisex", "Boys", "Girls"]);
  return new Set([g]);
}
