"use client";

import Link from "next/link";

export function ClosetTabs({ active }: { active: "wardrobe" | "outfits" }) {
  return (
    <div className="mt-2 flex gap-1 rounded-full bg-neutral-100 p-1 text-xs">
      <TabLink href="/wardrobe" active={active === "wardrobe"}>
        Wardrobe
      </TabLink>
      <TabLink href="/wardrobe/outfits" active={active === "outfits"}>
        My outfits
      </TabLink>
    </div>
  );
}

function TabLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={
        "flex-1 rounded-full px-3 py-1.5 text-center font-medium transition " +
        (active ? "bg-white text-brand-700 shadow-sm" : "text-neutral-600 hover:text-neutral-900")
      }
    >
      {children}
    </Link>
  );
}
