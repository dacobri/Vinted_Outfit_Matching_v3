"use client";

import { useEffect, useState } from "react";
import type { CatalogItem, Outfit, Profile, WardrobeItem } from "./types";
import seedWardrobe from "@/data/wardrobe.json";
import seedProfile from "@/data/profile.json";
import seedOutfits from "@/data/outfits.json";

type Key =
  | "wardrobe"
  | "outfits"
  | "profile"
  | "feedback"
  | "calendar"
  | "tour"
  | "cart"
  | "wishlist"
  | "wishlist_outfits"
  | "chat"
  | "selfie";

const PREFIX = "voma3";

function key(k: Key) {
  return `${PREFIX}:${k}`;
}

function readLocal<T>(k: Key, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key(k));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(k: Key, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key(k), JSON.stringify(value));
    window.dispatchEvent(new StorageEvent("storage", { key: key(k) }));
  } catch {
    /* quota exceeded — swallow */
  }
}

// Cross-component reactivity — any store write dispatches a window event
// that sibling hooks subscribe to, so badge counts update in real time.
function useSyncKey<T>(k: Key, initial: T) {
  const [state, setState] = useState<T>(initial);
  useEffect(() => {
    setState(readLocal<T>(k, initial));
    const onStorage = (e: StorageEvent) => {
      if (e.key === key(k)) setState(readLocal<T>(k, initial));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return [state, (next: T) => { setState(next); writeLocal(k, next); }] as const;
}

// ---------- Wardrobe ----------
export function useWardrobe() {
  const seed = (seedWardrobe as { items?: WardrobeItem[] }).items ?? [];
  const [items, set] = useSyncKey<WardrobeItem[]>("wardrobe", seed);
  return {
    items,
    add: (it: WardrobeItem) => set([it, ...items]),
    update: (id: string, patch: Partial<WardrobeItem>) =>
      set(items.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    remove: (id: string) => set(items.filter((x) => x.id !== id)),
    reset: () => set([]),
  };
}

export function useProfile() {
  const [profile, set] = useSyncKey<Profile>("profile", seedProfile as Profile);
  return { profile, save: (next: Profile) => set(next) };
}

export function useOutfits() {
  const seed = (seedOutfits as { outfits?: Outfit[] }).outfits ?? [];
  const [outfits, set] = useSyncKey<Outfit[]>("outfits", seed);
  return {
    outfits,
    add: (o: Outfit) => set([o, ...outfits]),
    update: (id: string, patch: Partial<Outfit>) =>
      set(outfits.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    remove: (id: string) => set(outfits.filter((x) => x.id !== id)),
  };
}

// ---------- Feedback ----------
export interface FeedbackEntry {
  outfitSignature: string;
  rating: "up" | "down";
  timestamp: string;
  reason?: string;
}

export function useFeedback() {
  const [entries, set] = useSyncKey<FeedbackEntry[]>("feedback", []);
  return {
    entries,
    log: (entry: FeedbackEntry) => set([entry, ...entries].slice(0, 200)),
  };
}

// ---------- Cart ----------
export type CartSource = "catalog" | "wardrobe";
export interface CartItem {
  source: CartSource;
  id: string;
  title: string;
  price?: number;
  image?: string;
  color?: string;
  subcategory?: string;
  condition?: string;
  qty: number;
  addedAt: string;
}

export function useCart() {
  const [items, set] = useSyncKey<CartItem[]>("cart", []);
  const add = (entry: Omit<CartItem, "qty" | "addedAt">): boolean => {
    if (items.some((x) => x.id === entry.id && x.source === entry.source)) return false;
    set([{ ...entry, qty: 1, addedAt: new Date().toISOString() }, ...items]);
    return true;
  };
  const addMany = (entries: Array<Omit<CartItem, "qty" | "addedAt">>) => {
    const next = [...items];
    for (const e of entries) {
      if (next.some((x) => x.id === e.id && x.source === e.source)) continue;
      next.unshift({ ...e, qty: 1, addedAt: new Date().toISOString() });
    }
    set(next);
  };
  const remove = (id: string, source: CartSource) =>
    set(items.filter((x) => !(x.id === id && x.source === source)));
  const setQty = (id: string, source: CartSource, qty: number) =>
    set(items.map((x) => (x.id === id && x.source === source ? { ...x, qty: Math.max(1, qty) } : x)));
  const clear = () => set([]);
  const total = items.reduce((acc, x) => acc + (x.price ?? 0) * x.qty, 0);
  return { items, add, addMany, remove, setQty, clear, total };
}

export function cartItemFromCatalog(item: CatalogItem): Omit<CartItem, "qty" | "addedAt"> {
  return {
    source: "catalog",
    id: item.id,
    title: item.title,
    price: item.price,
    color: item.color,
    subcategory: item.subcategory,
    condition: item.condition,
  };
}

// ---------- Wishlist ----------
export interface WishlistItem {
  source: "catalog" | "wardrobe";
  id: string;
  title: string;
  price?: number;
  color?: string;
  condition?: string;
  image?: string;
  addedAt: string;
}

export interface WishlistOutfit {
  wishlist_id: string;
  name: string;
  item_ids: string[];
  addedAt: string;
}

export function useWishlist() {
  const [items, setItems] = useSyncKey<WishlistItem[]>("wishlist", []);
  const [wishOutfits, setOutfits] = useSyncKey<WishlistOutfit[]>("wishlist_outfits", []);

  const addItem = (item: Omit<WishlistItem, "addedAt">): boolean => {
    if (items.some((x) => x.id === item.id && x.source === item.source)) return false;
    setItems([{ ...item, addedAt: new Date().toISOString() }, ...items]);
    return true;
  };
  const removeItem = (id: string, source: WishlistItem["source"]) =>
    setItems(items.filter((x) => !(x.id === id && x.source === source)));
  const isWishlisted = (id: string, source: WishlistItem["source"]) =>
    items.some((x) => x.id === id && x.source === source);
  const addOutfit = (outfit: { name: string; item_ids: string[] }): string => {
    const wishlist_id = Math.random().toString(36).slice(2, 10);
    setOutfits([
      { wishlist_id, name: outfit.name, item_ids: outfit.item_ids, addedAt: new Date().toISOString() },
      ...wishOutfits,
    ]);
    return wishlist_id;
  };
  const removeOutfit = (wishlist_id: string) =>
    setOutfits(wishOutfits.filter((x) => x.wishlist_id !== wishlist_id));

  return {
    items,
    outfits: wishOutfits,
    addItem,
    removeItem,
    isWishlisted,
    addOutfit,
    removeOutfit,
  };
}

// Convenience counters — used by the bottom-nav badge.
//
// HYDRATION NOTE: we intentionally initialize to {0, 0} and populate via
// `useEffect` so server and first client render always match. Reading
// localStorage in the component body (which is what we used to do) returns
// [] on the server and the real array on the first client render — the
// resulting badge <span> mismatch was the source of a React hydration error.
// The cost is a one-frame flash before the badge appears if the user already
// had cart/wishlist items on reload; acceptable for a non-critical indicator.
export function useCounts() {
  const [counts, setCounts] = useState({ cart: 0, wish: 0 });
  useEffect(() => {
    const refresh = () =>
      setCounts({
        cart: readLocal<CartItem[]>("cart", []).length,
        wish: readLocal<WishlistItem[]>("wishlist", []).length,
      });
    refresh();
    const onStorage = (e: StorageEvent) => {
      if (e.key === key("cart") || e.key === key("wishlist")) refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return counts;
}
