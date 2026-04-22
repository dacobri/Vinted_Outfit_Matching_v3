import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getClaude, MODEL_VISION } from "@/lib/claude";

export const runtime = "nodejs";

const BodySchema = z.object({ image: z.string().startsWith("data:") });

const TagSchema = z.object({
  name: z.string().optional(),
  category: z.enum(["top", "bottom", "outerwear", "dress", "shoes", "accessory", "bag", "other"]).optional(),
  color: z.string().optional(),
  pattern: z.string().optional(),
  material: z.string().optional(),
  season: z.enum(["spring", "summer", "autumn", "winter", "all"]).optional(),
  occasion: z.enum(["casual", "work", "formal", "sport", "evening", "any"]).optional(),
  formality: z.string().optional(),
  gender: z.string().optional(),
});

const PROMPT = `You are a fashion attribute extractor. Given an image of a single clothing item, return a JSON object with the following fields (omit any field you cannot confidently infer):
- name: short natural label (e.g. "navy cotton hoodie")
- category: one of top, bottom, outerwear, dress, shoes, accessory, bag, other
- color: primary color in natural English
- pattern: solid, striped, checked, graphic, floral, etc.
- material: cotton, denim, wool, leather, synthetic, etc.
- season: one of spring, summer, autumn, winter, all
- occasion: one of casual, work, formal, sport, evening, any
- formality: casual, smart casual, business, formal
- gender: men, women, unisex
Respond with JSON only — no prose, no markdown fences.`;

function parseImage(dataUrl: string): { media_type: "image/png" | "image/jpeg" | "image/gif" | "image/webp"; data: string } {
  const [header, data] = dataUrl.split(",", 2);
  const m = /data:(image\/\w+);base64/.exec(header ?? "");
  const media = (m?.[1] ?? "image/png").toLowerCase();
  const normalized = media === "image/jpg" ? "image/jpeg" : media;
  const allowed = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;
  const mediaType = (allowed.includes(normalized as typeof allowed[number]) ? normalized : "image/png") as typeof allowed[number];
  return { media_type: mediaType, data: data ?? "" };
}

export async function POST(req: Request) {
  const body = BodySchema.safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const client = getClaude();
  if (!client) {
    return NextResponse.json({
      name: "Garment",
      category: "top",
      color: "Unknown",
      season: "all",
      occasion: "casual",
    });
  }

  const { media_type, data } = parseImage(body.data.image);

  try {
    const response = await client.messages.create({
      model: MODEL_VISION,
      max_tokens: 512,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type, data } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    // Strip common markdown fences the model sometimes emits despite the prompt.
    const clean = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = TagSchema.safeParse(JSON.parse(clean));
    return NextResponse.json(
      parsed.success ? parsed.data : { category: "top", season: "all", occasion: "casual" }
    );
  } catch (err) {
    console.error("tag-garment error", err);
    return NextResponse.json({ category: "top", season: "all", occasion: "casual" });
  }
}
