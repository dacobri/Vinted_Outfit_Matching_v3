"use client";

import { useWardrobe, useOutfits } from "@/lib/store";

export function HomeStats() {
  const { items } = useWardrobe();
  const { outfits } = useOutfits();
  return (
    <div className="mt-3 grid grid-cols-3 gap-3">
      <StatTile label="Garments" value={items.length} />
      <StatTile label="Outfits" value={outfits.length} />
      <StatTile label="Catalog" value="44K+" />
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="card px-3 py-3 text-center">
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-xs text-neutral-500">{label}</p>
    </div>
  );
}
