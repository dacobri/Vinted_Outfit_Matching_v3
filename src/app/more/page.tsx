"use client";

import Link from "next/link";
import { Calendar, Heart, ShoppingBag, Sparkles, User } from "lucide-react";
import { useCounts } from "@/lib/store";

export default function MorePage() {
  const counts = useCounts();
  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3">
        <p className="text-xs uppercase tracking-widest text-neutral-500">More</p>
        <h1 className="text-2xl font-semibold">Account &amp; tools</h1>
      </header>

      <ul className="space-y-2">
        <Row
          href="/cart"
          icon={<ShoppingBag className="h-5 w-5" />}
          label="Cart"
          hint="Items ready to order"
          badge={counts.cart > 0 ? counts.cart : undefined}
        />
        <Row
          href="/wishlist"
          icon={<Heart className="h-5 w-5" />}
          label="Wishlist"
          hint="Saved pieces and outfits"
          badge={counts.wish > 0 ? counts.wish : undefined}
        />
        <Row
          href="/tryon"
          icon={<Sparkles className="h-5 w-5" />}
          label="Virtual try-on"
          hint="See an outfit on your selfie"
        />
        <Row
          href="/calendar"
          icon={<Calendar className="h-5 w-5" />}
          label="Weekly plan"
          hint="Schedule outfits for the week"
        />
        <Row
          href="/profile"
          icon={<User className="h-5 w-5" />}
          label="My profile"
          hint="Name, city, sizes, preferences"
        />
      </ul>

      <p className="mt-6 text-center text-[11px] text-neutral-400">
        Outfit Match V3 · ESADE PDAI · 2026
      </p>
    </div>
  );
}

function Row({
  href,
  icon,
  label,
  hint,
  badge,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
  badge?: number;
}) {
  return (
    <li>
      <Link href={href} className="card flex items-center gap-3 p-3 active:scale-[.99]">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{label}</p>
          <p className="truncate text-xs text-neutral-500">{hint}</p>
        </div>
        {badge ? (
          <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
            {badge}
          </span>
        ) : null}
      </Link>
    </li>
  );
}
