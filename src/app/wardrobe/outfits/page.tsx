"use client";

import { OutfitsList } from "@/components/wardrobe/OutfitsList";
import { ClosetTabs } from "@/components/wardrobe/ClosetTabs";

export default function MyOutfitsPage() {
  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3">
        <p className="text-xs uppercase tracking-widest text-neutral-500">Closet</p>
        <h1 className="text-2xl font-semibold">My outfits</h1>
        <p className="text-xs text-neutral-500">
          Looks you&rsquo;ve saved — built from your wardrobe, the catalog, or the stylist crew.
        </p>
      </header>
      <ClosetTabs active="outfits" />
      <div className="mt-3">
        <OutfitsList />
      </div>
    </div>
  );
}
