"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useWardrobe } from "@/lib/store";
import { UploadDialog } from "@/components/wardrobe/UploadDialog";
import { WardrobeItemCard } from "@/components/ui/ItemCard";
import { ClosetTabs } from "@/components/wardrobe/ClosetTabs";

export default function WardrobeIndexPage() {
  const { items } = useWardrobe();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<string>("all");

  const categories = Array.from(new Set(items.map((x) => x.category || "other")));
  const filtered = filter === "all" ? items : items.filter((x) => (x.category || "other") === filter);

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-neutral-500">Closet</p>
          <h1 className="text-2xl font-semibold">My wardrobe</h1>
          <p className="text-xs text-neutral-500">
            {items.length} garments · background removal runs on-device
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setOpen(true)} data-tour="wardrobe-upload">
          <Plus className="h-4 w-4" /> Add
        </button>
      </header>

      <ClosetTabs active="wardrobe" />

      <div className="scroll-row mt-2 flex gap-2 overflow-x-auto py-1">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
          All
        </FilterChip>
        {categories.map((c) => (
          <FilterChip key={c} active={filter === c} onClick={() => setFilter(c)}>
            {c}
          </FilterChip>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center gap-3 p-8 text-center">
          <p className="text-sm font-medium">No garments yet</p>
          <p className="text-xs text-neutral-500">
            Upload a photo — the app removes the background with WebGPU and Claude Vision tags it.
          </p>
          <button className="btn btn-primary" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Upload first garment
          </button>
        </div>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3">
          {filtered.map((it) => (
            <li key={it.id}>
              <WardrobeItemCard item={it} />
            </li>
          ))}
        </ul>
      )}

      <UploadDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function FilterChip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "shrink-0 rounded-full px-3 py-1 text-xs font-medium ring-1 transition " +
        (active ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-neutral-700 ring-neutral-200")
      }
    >
      {children}
    </button>
  );
}
