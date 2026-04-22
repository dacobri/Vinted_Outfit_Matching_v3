"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, HeartOff, ShoppingBag } from "lucide-react";
import { formatPrice, imageUrl, truncate } from "@/lib/utils";
import { cartItemFromCatalog, useCart, useWishlist } from "@/lib/store";
import type { CatalogItem, WardrobeItem } from "@/lib/types";

export function CatalogItemCard({
  item,
  compact = false,
  showActions = true,
  explanation,
}: {
  item: CatalogItem;
  compact?: boolean;
  showActions?: boolean;
  explanation?: string;
}) {
  const cart = useCart();
  const wl = useWishlist();
  const wishlisted = wl.isWishlisted(item.id, "catalog");
  return (
    <div className="card overflow-hidden">
      <Link href={`/catalog/${item.id}`} className="block">
        <div className={"relative bg-neutral-50 " + (compact ? "aspect-[3/4]" : "aspect-[4/5]")}>
          <Image
            src={imageUrl(item.id)}
            alt={item.title}
            fill
            sizes="(max-width:640px) 50vw, 200px"
            className="object-cover"
            unoptimized
          />
          {item.condition && (
            <span className={"pill absolute left-2 top-2 " + conditionClass(item.condition)}>
              {item.condition}
            </span>
          )}
        </div>
      </Link>
      <div className="p-2.5">
        <Link href={`/catalog/${item.id}`} className="block">
          <p className="truncate text-sm font-medium">{truncate(item.title, 44)}</p>
          <p className="mt-0.5 truncate text-[11px] text-neutral-500">
            {[item.subcategory, item.color].filter(Boolean).join(" · ") || "—"}
          </p>
          {explanation && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-brand-700">{explanation}</p>
          )}
          <p className="mt-1 text-sm font-semibold text-brand-700">
            {item.price ? formatPrice(item.price) : "—"}
          </p>
        </Link>
        {showActions && (
          <div className="mt-2 flex gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                cart.add(cartItemFromCatalog(item));
              }}
              className="btn btn-outline flex-1 !py-1.5 text-[11px]"
              aria-label="Add to cart"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Cart
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                if (wishlisted) wl.removeItem(item.id, "catalog");
                else wl.addItem({ source: "catalog", id: item.id, title: item.title, price: item.price, color: item.color, condition: item.condition });
              }}
              className={
                "btn !py-1.5 text-[11px] " +
                (wishlisted ? "btn-primary" : "btn-outline")
              }
              aria-label="Wishlist"
            >
              {wishlisted ? <HeartOff className="h-3.5 w-3.5" /> : <Heart className="h-3.5 w-3.5" />}
              {wishlisted ? "Saved" : "Save"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function WardrobeItemCard({
  item,
  showActions = true,
  compact = false,
  explanation,
}: {
  item: WardrobeItem;
  showActions?: boolean;
  compact?: boolean;
  explanation?: string;
}) {
  return (
    <div className="card overflow-hidden">
      <Link href={`/wardrobe/${item.id}`} className="block">
        <div className={"relative bg-neutral-50 " + (compact ? "aspect-[3/4]" : "aspect-[4/5]")}>
          {item.imagePath ? (
            <Image
              src={item.imagePath}
              alt={item.name ?? item.category}
              fill
              sizes="(max-width:640px) 50vw, 200px"
              className="object-contain p-2"
              unoptimized={item.imagePath.startsWith("data:")}
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-xs text-neutral-300">no image</div>
          )}
          <span className="pill absolute left-2 top-2 bg-white/90">In closet</span>
        </div>
      </Link>
      <div className="p-2.5">
        <Link href={`/wardrobe/${item.id}`} className="block">
          <p className="truncate text-sm font-medium">{item.name ?? item.category}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="pill-muted">{item.category}</span>
            {item.color && <span className="pill-muted">{item.color}</span>}
            {item.season && <span className="pill-muted">{item.season}</span>}
          </div>
          {explanation && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-brand-700">{explanation}</p>
          )}
        </Link>
        {showActions && (
          <div className="mt-2 flex gap-1">
            <Link
              href={`/wardrobe/${item.id}`}
              className="btn btn-outline flex-1 !py-1.5 text-[11px]"
            >
              Match
            </Link>
            <Link
              href={`/assistant?seed=wardrobe:${item.id}`}
              className="btn btn-primary flex-1 !py-1.5 text-[11px]"
            >
              Style
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function conditionClass(c: string): string {
  const k = c.toLowerCase();
  if (k === "new") return "!bg-emerald-100 !text-emerald-800 !ring-emerald-200";
  if (k === "like new") return "!bg-sky-100 !text-sky-800 !ring-sky-200";
  if (k === "good") return "!bg-amber-100 !text-amber-800 !ring-amber-200";
  if (k === "fair") return "!bg-rose-100 !text-rose-800 !ring-rose-200";
  return "";
}
