"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Shirt, MessageCircle, Search, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCounts } from "@/lib/store";

const tabs = [
  { href: "/", label: "Home", icon: Home, tour: "nav-home" },
  { href: "/wardrobe", label: "Closet", icon: Shirt, tour: "nav-closet" },
  { href: "/assistant", label: "Stylist", icon: MessageCircle, tour: "nav-stylist" },
  { href: "/catalog", label: "Catalog", icon: Search, tour: "nav-catalog" },
  { href: "/more", label: "More", icon: MoreHorizontal, tour: "nav-more" },
] as const;

/**
 * BottomNav is a natural flex child of `.app-shell` — no `position: fixed`
 * tricks. `.app-shell` itself is sized via `100dvh`/`100svh`, so the nav
 * stays visible on mobile Safari even when the URL bar expands or collapses.
 * Inside the iPhone frame on desktop, `.iphone-screen` sizes the shell.
 */
export function BottomNav() {
  const pathname = usePathname();
  const counts = useCounts();
  if (pathname === "/welcome") return null;
  const totalBadge = counts.cart + counts.wish;
  return (
    <nav
      aria-label="Primary"
      className="flex-none border-t border-black/5 bg-white/95 backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="flex items-stretch justify-around">
        {tabs.map(({ href, label, icon: Icon, tour }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : href === "/wardrobe"
              ? pathname.startsWith("/wardrobe")
              : href === "/catalog"
              ? pathname.startsWith("/catalog")
              : pathname.startsWith(href);
          const showBadge = href === "/more" && totalBadge > 0;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition",
                  active ? "text-brand-700" : "text-neutral-500 hover:text-neutral-800"
                )}
                data-tour={tour}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
                <span>{label}</span>
                {showBadge && (
                  <span className="absolute right-4 top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-brand-600 px-1 text-[9px] font-semibold text-white">
                    {totalBadge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
