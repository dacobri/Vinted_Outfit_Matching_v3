"use client";

import { TourProvider as InHouseProvider, type TourStep } from "./Tour";

const STEPS: TourStep[] = [
  {
    title: "Welcome",
    body: "30-second tour — every step highlights a feature. Skip any time with × or Escape.",
    side: "top",
  },
  {
    title: "Home",
    body: "Daily briefing: weather, an outfit-of-the-day pick, and shortcuts.",
    target: '[data-tour="nav-home"]',
    side: "top",
  },
  {
    title: "Closet",
    body: "Upload garments — background removal runs on-device (WebGPU ONNX) and Claude Vision tags each piece. Sub-tab for your saved outfits.",
    target: '[data-tour="nav-closet"]',
    side: "top",
  },
  {
    title: "Stylist",
    body: "A 4-agent Claude crew — Stylist · Trend · Budget · Synth — with tool calling and retrieval over 44K items. The conversation persists across pages.",
    target: '[data-tour="nav-stylist"]',
    side: "top",
  },
  {
    title: "Catalog",
    body: "Semantic search over 44K items. Filters by gender / season / price + sort. Tap any item to see outfits built around it, with matches and a role-aware bundle.",
    target: '[data-tour="nav-catalog"]',
    side: "top",
  },
  {
    title: "More",
    body: "Cart, wishlist, virtual try-on, profile and calendar live here. Badge counts visible at a glance.",
    target: '[data-tour="nav-more"]',
    side: "top",
  },
];

export function TourProvider({ children }: { children: React.ReactNode }) {
  return <InHouseProvider steps={STEPS}>{children}</InHouseProvider>;
}
