import { NextResponse } from "next/server";
import { getMatches, getOutfitBundle, getItem } from "@/lib/matching";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") ?? "match";
  const n = Math.min(Number(url.searchParams.get("n") ?? 6), 12);
  const profileGender = url.searchParams.get("profileGender") ?? undefined;

  const seed = getItem(params.id);
  if (!seed) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (mode === "bundle") {
    const bundle = getOutfitBundle(params.id, n, profileGender);
    return NextResponse.json({ seed, bundle });
  }
  const matches = getMatches(params.id, n, profileGender);
  return NextResponse.json({ seed, matches });
}
