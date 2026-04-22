"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Filter, Search, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CatalogItem } from "@/lib/types";
import { CatalogItemCard } from "@/components/ui/ItemCard";
import { useProfile } from "@/lib/store";

const PAGE_SIZE = 24;
const SEASONS = ["Summer", "Fall", "Winter", "Spring"] as const;
const GENDERS = ["", "Men", "Women", "Unisex"] as const;
type Gender = (typeof GENDERS)[number];
type Sort = "relevance" | "price_asc" | "price_desc";

interface Filters {
  gender: Gender;
  seasons: string[]; // multi-select
  minPrice?: number;
  maxPrice?: number;
  sort: Sort;
}

export default function CatalogPage() {
  const { profile } = useProfile();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"semantic" | "keyword">("semantic");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [effectiveMode, setEffectiveMode] = useState<string>("");
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<Filters>({
    gender: (profile.gender === "Men" || profile.gender === "Women" ? profile.gender : ""),
    seasons: [],
    sort: "relevance",
  });
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.gender) n++;
    if (filters.seasons.length) n++;
    if (filters.minPrice !== undefined) n++;
    if (filters.maxPrice !== undefined) n++;
    if (filters.sort !== "relevance") n++;
    return n;
  }, [filters]);

  async function run(nextQuery = query, nextMode = mode, nextFilters = filters) {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      p.set("q", nextQuery);
      p.set("mode", nextMode);
      p.set("limit", "48");
      if (nextFilters.gender) p.set("gender", nextFilters.gender);
      if (nextFilters.seasons.length) p.set("seasons", nextFilters.seasons.join(","));
      if (nextFilters.minPrice !== undefined) p.set("minPrice", String(nextFilters.minPrice));
      if (nextFilters.maxPrice !== undefined) p.set("maxPrice", String(nextFilters.maxPrice));
      if (nextFilters.sort !== "relevance") p.set("sort", nextFilters.sort);
      const res = await fetch(`/api/catalog/search?${p.toString()}`);
      const json = (await res.json()) as { items: CatalogItem[]; mode: string };
      setItems(json.items ?? []);
      setEffectiveMode(json.mode);
      setPage(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const slice = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3">
        <p className="text-xs uppercase tracking-widest text-neutral-500">Catalog</p>
        <h1 className="text-2xl font-semibold">Browse &amp; match</h1>
        <p className="text-xs text-neutral-500">Tap an item to see outfits built around it.</p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
        className="card flex items-center gap-2 p-2"
      >
        <Search className="ml-2 h-4 w-4 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder='Try "cozy autumn jumper" or "navy dress shirt"'
          className="flex-1 bg-transparent px-1 py-2 text-sm outline-none"
        />
        <button className="btn btn-primary !px-3" disabled={loading}>
          {loading ? "…" : "Search"}
        </button>
      </form>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-600">
        <button
          onClick={() => {
            setMode("semantic");
            void run(query, "semantic");
          }}
          className={cn(
            "rounded-full px-3 py-1 ring-1 transition",
            mode === "semantic" ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-neutral-200"
          )}
        >
          <Sparkles className="mr-1 inline h-3 w-3" /> Semantic
        </button>
        <button
          onClick={() => {
            setMode("keyword");
            void run(query, "keyword");
          }}
          className={cn(
            "rounded-full px-3 py-1 ring-1 transition",
            mode === "keyword" ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-neutral-200"
          )}
        >
          Keyword
        </button>

        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className={cn(
            "ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 ring-1 transition",
            activeFilterCount > 0 ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-neutral-200"
          )}
        >
          <Filter className="h-3 w-3" />
          Filter{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ""}
        </button>

        <select
          value={filters.sort}
          onChange={(e) => {
            const next = { ...filters, sort: e.target.value as Sort };
            setFilters(next);
            void run(query, mode, next);
          }}
          className="rounded-full bg-white px-3 py-1 ring-1 ring-neutral-200"
        >
          <option value="relevance">Sort · relevance</option>
          <option value="price_asc">Price ↑</option>
          <option value="price_desc">Price ↓</option>
        </select>
      </div>

      {effectiveMode === "keyword_fallback" && (
        <p className="mt-1 text-[11px] text-amber-700">Semantic fallback to keyword (no embeddings index yet).</p>
      )}
      <p className="mt-1 text-[11px] text-neutral-400">
        {items.length} result{items.length === 1 ? "" : "s"}
      </p>

      {activeFilterCount > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {filters.gender && (
            <ActiveChip onClear={() => applyFilters({ ...filters, gender: "" })}>
              {filters.gender}
            </ActiveChip>
          )}
          {filters.seasons.map((s) => (
            <ActiveChip
              key={s}
              onClear={() => applyFilters({ ...filters, seasons: filters.seasons.filter((x) => x !== s) })}
            >
              {s}
            </ActiveChip>
          ))}
          {(filters.minPrice !== undefined || filters.maxPrice !== undefined) && (
            <ActiveChip onClear={() => applyFilters({ ...filters, minPrice: undefined, maxPrice: undefined })}>
              €{filters.minPrice ?? 0}–{filters.maxPrice ?? "∞"}
            </ActiveChip>
          )}
          {filters.sort !== "relevance" && (
            <ActiveChip onClear={() => applyFilters({ ...filters, sort: "relevance" })}>
              {filters.sort === "price_asc" ? "Price ↑" : "Price ↓"}
            </ActiveChip>
          )}
        </div>
      )}

      {items.length === 0 && !loading ? (
        <p className="mt-8 text-center text-sm text-neutral-500">No results. Try broadening your filters.</p>
      ) : (
        <>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {slice.map((it) => (
              <li key={it.id}>
                <CatalogItemCard item={it} />
              </li>
            ))}
          </ul>
          {pageCount > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                className="btn btn-outline !py-1.5 text-xs"
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="text-xs text-neutral-500">Page {page + 1} / {pageCount}</span>
              <button
                className="btn btn-outline !py-1.5 text-xs"
                onClick={() => setPage(Math.min(pageCount - 1, page + 1))}
                disabled={page >= pageCount - 1}
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}

      {filterOpen && (
        <FilterSheet
          filters={filters}
          onClose={() => setFilterOpen(false)}
          onApply={(next) => {
            applyFilters(next);
            setFilterOpen(false);
          }}
        />
      )}
    </div>
  );

  function applyFilters(next: Filters) {
    setFilters(next);
    void run(query, mode, next);
  }
}

function ActiveChip({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-800 ring-1 ring-brand-100">
      {children}
      <button type="button" onClick={onClear} aria-label="Remove filter" className="text-brand-600">
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

function FilterSheet({
  filters,
  onClose,
  onApply,
}: {
  filters: Filters;
  onClose: () => void;
  onApply: (f: Filters) => void;
}) {
  const [draft, setDraft] = useState<Filters>(filters);
  const toggleSeason = (s: string) =>
    setDraft((d) => ({
      ...d,
      seasons: d.seasons.includes(s) ? d.seasons.filter((x) => x !== s) : [...d.seasons, s],
    }));

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="w-full rounded-t-3xl bg-white p-5 shadow-2xl animate-slide-up sm:mx-auto sm:max-w-xl sm:mb-6 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Filters</h2>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-neutral-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </header>

        <section className="mt-2">
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-neutral-500">Gender</h3>
          <div className="flex flex-wrap gap-1">
            {GENDERS.map((g) => (
              <button
                key={g || "any"}
                type="button"
                onClick={() => setDraft({ ...draft, gender: g })}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium ring-1 transition",
                  draft.gender === g ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-neutral-700 ring-neutral-200"
                )}
              >
                {g || "Any"}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-4">
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-neutral-500">
            Season · pick any number
          </h3>
          <div className="flex flex-wrap gap-2">
            {SEASONS.map((s) => {
              const on = draft.seasons.includes(s);
              return (
                <label
                  key={s}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition",
                    on ? "border-brand-600 bg-brand-50 text-brand-800" : "border-neutral-200 bg-white text-neutral-700"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleSeason(s)}
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  {s}
                </label>
              );
            })}
          </div>
        </section>

        <section className="mt-4">
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-neutral-500">Price</h3>
          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              placeholder="Min €"
              value={draft.minPrice ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, minPrice: e.target.value === "" ? undefined : Number(e.target.value) })
              }
              className="input"
            />
            <span className="text-neutral-400">–</span>
            <input
              type="number"
              inputMode="numeric"
              placeholder="Max €"
              value={draft.maxPrice ?? ""}
              onChange={(e) =>
                setDraft({ ...draft, maxPrice: e.target.value === "" ? undefined : Number(e.target.value) })
              }
              className="input"
            />
          </div>
        </section>

        <section className="mt-4">
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-neutral-500">Sort</h3>
          <select
            className="input"
            value={draft.sort}
            onChange={(e) => setDraft({ ...draft, sort: e.target.value as Sort })}
          >
            <option value="relevance">Relevance</option>
            <option value="price_asc">Price — low to high</option>
            <option value="price_desc">Price — high to low</option>
          </select>
        </section>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            className="btn btn-outline flex-1"
            onClick={() => setDraft({ gender: "", seasons: [], sort: "relevance" })}
          >
            Clear all
          </button>
          <button type="button" className="btn btn-primary flex-1" onClick={() => onApply(draft)}>
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
