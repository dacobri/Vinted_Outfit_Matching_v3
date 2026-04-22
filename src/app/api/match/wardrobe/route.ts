import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getCatalogMatchesForWardrobe,
  getWardrobeMatchesForWardrobe,
  getCatalogBundleForWardrobe,
  getWardrobeBundleForWardrobe,
} from "@/lib/matching";
import type { WardrobeItem } from "@/lib/types";

export const runtime = "nodejs";

const Body = z.object({
  seed: z.custom<WardrobeItem>(),
  wardrobe: z.array(z.custom<WardrobeItem>()),
  mode: z.enum(["match", "bundle"]).default("match"),
  scope: z.enum(["catalog", "wardrobe"]).default("catalog"),
  n: z.number().int().min(1).max(12).optional(),
  profileGender: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const { seed, wardrobe, mode, scope, profileGender } = parsed.data;
  const n = parsed.data.n ?? (mode === "bundle" ? 4 : 6);

  if (mode === "bundle" && scope === "catalog") {
    return NextResponse.json({ bundle: getCatalogBundleForWardrobe(seed, n, profileGender) });
  }
  if (mode === "bundle" && scope === "wardrobe") {
    return NextResponse.json({ bundle: getWardrobeBundleForWardrobe(seed, wardrobe, n) });
  }
  if (mode === "match" && scope === "catalog") {
    return NextResponse.json({ matches: getCatalogMatchesForWardrobe(seed, n, profileGender) });
  }
  return NextResponse.json({ matches: getWardrobeMatchesForWardrobe(seed, wardrobe, n) });
}
