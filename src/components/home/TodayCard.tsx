"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Calendar, CheckCircle2, Plus, Shuffle, Sparkles } from "lucide-react";
import { useOutfits, useProfile, useWardrobe } from "@/lib/store";
import type { Outfit, WardrobeItem } from "@/lib/types";
import { truncate } from "@/lib/utils";

/**
 * "Today's outfit" card — fills the bottom of the homescreen.
 * Picks a saved outfit that fits today by simple heuristics (season match
 * on wardrobe items → occasion fallback → most-recent) and exposes a
 * "Wear this today" CTA that schedules the outfit on the current date.
 * If no outfits are saved yet, becomes a CTA card pointing to the builder.
 */
export function TodayCard() {
  const { profile } = useProfile();
  const { items: wardrobe } = useWardrobe();
  const { outfits, update } = useOutfits();
  const wardrobeById = useMemo(() => new Map(wardrobe.map((x) => [x.id, x])), [wardrobe]);
  // `new Date()` would land on different months / days between a
  // UTC Vercel function and a Europe-CET browser. Defer any time-dependent
  // value to an effect so server + first client render match.
  const [season, setSeason] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    setSeason(inferSeason(profile.city));
    setToday(new Date().toISOString().slice(0, 10));
  }, [profile.city]);
  const [shuffle, setShuffle] = useState(0);
  const pick = useMemo(
    () => pickOutfit(outfits, wardrobeById, season ?? "all", shuffle),
    [outfits, wardrobeById, season, shuffle]
  );

  if (outfits.length === 0) {
    return (
      <section className="card mt-3 p-3">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Your first outfit</p>
            <p className="text-[11px] text-neutral-500">No outfits saved yet.</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-neutral-600">
          Build a look from your closet or ask the stylist crew to put one together.
        </p>
        <div className="mt-3 flex gap-2">
          <Link href="/wardrobe" className="btn btn-primary flex-1 !py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> From closet
          </Link>
          <Link href="/assistant" className="btn btn-outline flex-1 !py-1.5 text-xs">
            Ask stylist
          </Link>
        </div>
      </section>
    );
  }

  if (!pick) return null;

  // `today` is populated after mount (see effect above) to avoid SSR-vs-client
  // date mismatch. Until then we treat the pick as not-yet-scheduled.
  const scheduledToday = today !== null && pick.scheduledFor === today;

  return (
    <section className="card mt-6 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
            <Calendar className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-700">
              Today&rsquo;s pick
            </p>
            <p className="text-sm font-semibold">{pick.name}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShuffle((s) => s + 1)}
          className="btn btn-ghost !py-1.5 text-xs"
          aria-label="Shuffle suggestion"
        >
          <Shuffle className="h-3.5 w-3.5" />
        </button>
      </div>

      <ul className="mt-2 grid grid-cols-4 gap-1.5">
        {pick.items.slice(0, 4).map((it) => {
          const w = it.source === "wardrobe" ? wardrobeById.get(it.id) : undefined;
          return (
            <li key={`${it.source}-${it.id}`} className="relative aspect-square overflow-hidden rounded-xl bg-neutral-50">
              {w?.imagePath ? (
                <Image
                  src={w.imagePath}
                  alt={w.name ?? ""}
                  fill
                  className="object-contain p-1"
                  unoptimized={w.imagePath.startsWith("data:")}
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-[10px] text-neutral-400">
                  {it.source}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex gap-2">
        {scheduledToday ? (
          <button className="btn btn-outline flex-1 !py-1.5 text-xs" disabled>
            <CheckCircle2 className="h-3.5 w-3.5" /> Scheduled for today
          </button>
        ) : (
          <button
            type="button"
            onClick={() => today && update(pick.id, { scheduledFor: today })}
            disabled={!today}
            className="btn btn-primary flex-1 !py-1.5 text-xs"
          >
            <Calendar className="h-3.5 w-3.5" /> Wear this today
          </button>
        )}
        <Link href="/wardrobe/outfits" className="btn btn-outline !py-1.5 text-xs">
          See all
        </Link>
      </div>
    </section>
  );
}

function pickOutfit(
  outfits: Outfit[],
  wardrobe: Map<string, WardrobeItem>,
  season: string,
  salt: number
): Outfit | null {
  if (outfits.length === 0) return null;
  const seasonMatches = outfits.filter((o) =>
    o.items.some((it) => {
      const w = it.source === "wardrobe" ? wardrobe.get(it.id) : undefined;
      return w?.season === season || w?.season === "all";
    })
  );
  const pool = seasonMatches.length > 0 ? seasonMatches : outfits;
  const byRecency = [...pool].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return byRecency[salt % byRecency.length];
}

function inferSeason(_city?: string): string {
  const m = new Date().getMonth() + 1;
  if (m >= 3 && m <= 5) return "spring";
  if (m >= 6 && m <= 8) return "summer";
  if (m >= 9 && m <= 11) return "autumn";
  return "winter";
}
