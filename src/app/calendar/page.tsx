"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useOutfits, useWardrobe } from "@/lib/store";
import type { Outfit, WardrobeItem } from "@/lib/types";
import { cn } from "@/lib/utils";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function startOfWeek(d: Date): Date {
  const copy = new Date(d);
  const day = (copy.getDay() + 6) % 7; // Monday=0
  copy.setDate(copy.getDate() - day);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export default function CalendarPage() {
  const { outfits, update } = useOutfits();
  const { items } = useWardrobe();
  // `new Date()` is timezone-sensitive — server (likely UTC) and client
  // (likely Europe/Madrid) can land on different Mondays. Defer the compute
  // to an effect so server and first client render produce identical markup.
  const [weekStart, setWeekStart] = useState<Date | null>(null);
  useEffect(() => setWeekStart(startOfWeek(new Date())), []);
  const [selectedOutfit, setSelectedOutfit] = useState<string | null>(null);

  const days = useMemo(() => {
    if (!weekStart) return [] as Date[];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return d;
    });
  }, [weekStart]);

  const wardrobeById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  function schedule(outfitId: string, dateIso: string) {
    update(outfitId, { scheduledFor: dateIso });
    setSelectedOutfit(null);
  }
  function clearSchedule(outfitId: string) {
    update(outfitId, { scheduledFor: undefined });
  }

  function shiftWeek(delta: number) {
    if (!weekStart) return;
    const d = new Date(weekStart);
    d.setDate(d.getDate() + delta * 7);
    setWeekStart(d);
  }

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-neutral-500">Plan</p>
          <h1 className="text-2xl font-semibold">Weekly outfit plan</h1>
          <p className="text-xs text-neutral-500">Assign saved outfits to days. Push reminders next.</p>
        </div>
      </header>

      <div className="mb-2 flex items-center justify-between">
        <button className="btn btn-outline !py-1.5 text-xs" onClick={() => shiftWeek(-1)}>
          <ChevronLeft className="h-4 w-4" /> Prev
        </button>
        <p className="text-xs font-medium">
          {weekStart
            ? `Week of ${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
            : "…"}
        </p>
        <button className="btn btn-outline !py-1.5 text-xs" onClick={() => shiftWeek(+1)}>
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <ul className="space-y-2">
        {days.map((d) => {
          const iso = isoDate(d);
          const outfit = outfits.find((o) => o.scheduledFor === iso);
          return (
            <li key={iso} className="card p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">
                    {d.toLocaleDateString(undefined, { weekday: "short" })}{" "}
                    <span className="text-neutral-500">{d.getDate()}</span>
                  </p>
                  <p className="text-[11px] text-neutral-400">{iso}</p>
                </div>
                <button
                  className="btn btn-outline !py-1.5 text-xs"
                  onClick={() => setSelectedOutfit((s) => (s === iso ? null : iso))}
                >
                  {outfit ? "Change" : "Assign"}
                </button>
              </div>
              {outfit ? (
                <PlannedOutfit outfit={outfit} wardrobeById={wardrobeById} onClear={() => clearSchedule(outfit.id)} />
              ) : selectedOutfit === iso ? (
                <OutfitPicker
                  outfits={outfits}
                  wardrobeById={wardrobeById}
                  onPick={(id) => schedule(id, iso)}
                />
              ) : (
                <p className="mt-2 text-xs text-neutral-400">No outfit scheduled.</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PlannedOutfit({
  outfit,
  wardrobeById,
  onClear,
}: {
  outfit: Outfit;
  wardrobeById: Map<string, WardrobeItem>;
  onClear: () => void;
}) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="flex -space-x-2">
        {outfit.items.slice(0, 4).map((it) => {
          const w = it.source === "wardrobe" ? wardrobeById.get(it.id) : undefined;
          return (
            <div
              key={it.id}
              className="relative h-10 w-10 overflow-hidden rounded-full bg-neutral-50 ring-2 ring-white"
            >
              {w?.imagePath ? (
                <Image src={w.imagePath} alt={w.name ?? ""} fill className="object-contain p-0.5" unoptimized={w.imagePath.startsWith("data:")} />
              ) : (
                <div className="grid h-full w-full place-items-center text-[9px] text-neutral-400">?</div>
              )}
            </div>
          );
        })}
      </div>
      <p className="flex-1 truncate text-sm">{outfit.name}</p>
      <button className="btn btn-ghost !px-2" onClick={onClear} aria-label="Clear">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function OutfitPicker({
  outfits,
  wardrobeById,
  onPick,
}: {
  outfits: Outfit[];
  wardrobeById: Map<string, WardrobeItem>;
  onPick: (id: string) => void;
}) {
  if (outfits.length === 0) {
    return (
      <p className="mt-2 text-xs text-neutral-500">
        No outfits saved yet. Build one in <span className="font-medium">Build</span>.
      </p>
    );
  }
  return (
    <ul className="mt-2 space-y-1">
      {outfits.map((o) => (
        <li key={o.id}>
          <button
            className={cn("flex w-full items-center gap-2 rounded-xl p-2 text-left hover:bg-brand-50")}
            onClick={() => onPick(o.id)}
          >
            <div className="flex -space-x-1">
              {o.items.slice(0, 3).map((it) => {
                const w = it.source === "wardrobe" ? wardrobeById.get(it.id) : undefined;
                return (
                  <div key={it.id} className="relative h-7 w-7 overflow-hidden rounded-full bg-neutral-50 ring-2 ring-white">
                    {w?.imagePath ? (
                      <Image src={w.imagePath} alt="" fill className="object-contain p-0.5" unoptimized={w.imagePath.startsWith("data:")} />
                    ) : null}
                  </div>
                );
              })}
            </div>
            <span className="flex-1 truncate text-sm">{o.name}</span>
            <span className="text-[11px] text-neutral-500">{o.items.length} items</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
