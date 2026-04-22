import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getClaude, MODEL } from "@/lib/claude";
import { fetchWeather } from "@/lib/weather";

export const runtime = "nodejs";

const Body = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      category: z.string(),
      color: z.string().optional(),
      pattern: z.string().optional(),
      material: z.string().optional(),
      season: z.string().optional(),
      occasion: z.string().optional(),
    })
  ),
  city: z.string().optional(),
  occasion: z.string().optional(),
});

const Score = z.object({
  color: z.number().min(0).max(100),
  weather: z.number().min(0).max(100),
  occasion: z.number().min(0).max(100),
  coherence: z.number().min(0).max(100),
  total: z.number().min(0).max(100),
  rationale: z.string(),
});

type BodyT = z.infer<typeof Body>;

function heuristicScore(items: BodyT["items"]): z.infer<typeof Score> {
  const colors = new Set(items.map((i) => (i.color ?? "").toLowerCase()).filter(Boolean));
  const seasons = new Set(items.map((i) => i.season ?? "all"));
  const occasions = new Set(items.map((i) => i.occasion ?? "any"));
  const uniqueCats = new Set(items.map((i) => i.category));
  const color = Math.round(Math.min(100, 50 + colors.size * 15));
  const weather = seasons.has("all") || seasons.size <= 2 ? 80 : 55;
  const occasion = occasions.size <= 2 ? 78 : 55;
  const coherence = uniqueCats.size >= 2 ? 80 : 55;
  const total = Math.round((color + weather + occasion + coherence) / 4);
  return {
    color,
    weather,
    occasion,
    coherence,
    total,
    rationale: `Heuristic: ${colors.size} unique colors, ${uniqueCats.size} categories. Claude-backed scoring is disabled — configure ANTHROPIC_API_KEY for richer critique.`,
  };
}

const PROMPT = (weather: unknown, occasion: string, items: unknown) =>
  `You are a fashion critic. Score this outfit on four 0-100 dimensions and provide a one-sentence rationale.

Weather context: ${JSON.stringify(weather)}
Occasion: ${occasion}
Items:
${JSON.stringify(items, null, 2)}

Dimensions:
- color: colour harmony (complementary, analogous, neutrals)
- weather: fit for the given temperature/precipitation
- occasion: appropriateness for the stated occasion
- coherence: overall styling coherence (silhouette, formality balance)

Return JSON only with keys: color, weather, occasion, coherence, total (average of the four), rationale. No markdown fences.`;

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const body = parsed.data;
  const client = getClaude();
  if (!client || body.items.length === 0) {
    return NextResponse.json(heuristicScore(body.items));
  }

  const weather = body.city ? await fetchWeather(body.city).catch(() => null) : null;
  try {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 512,
      messages: [{ role: "user", content: PROMPT(weather, body.occasion ?? "casual", body.items) }],
    });
    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const score = Score.safeParse(JSON.parse(text));
    if (score.success) return NextResponse.json(score.data);
  } catch (err) {
    console.error("score-outfit LLM error", err);
  }
  return NextResponse.json(heuristicScore(body.items));
}
