import { NextResponse } from "next/server";
import { getCatalogItem } from "@/lib/catalog";

export const runtime = "nodejs";

/**
 * Resolve a comma-separated list of catalog ids to full CatalogItem objects.
 * Used by the stylist chat to render inline product cards for
 * `CATALOG_ITEM:<id>` markers the agent emits.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.searchParams.get("ids") ?? "";
  const ids = raw.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 60);
  const items = ids.map((id) => getCatalogItem(id)).filter(Boolean);
  return NextResponse.json({ items });
}
