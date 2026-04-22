import { NextResponse } from "next/server";
import { fetchWeather } from "@/lib/weather";

export const runtime = "nodejs";
export const revalidate = 1800;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const city = url.searchParams.get("city") ?? "Barcelona";
  const data = await fetchWeather(city);
  if (!data) return NextResponse.json({ error: "weather_unavailable" }, { status: 502 });
  return NextResponse.json(data);
}
