import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { runStylistCrew, type AgentContext } from "@/lib/agents";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  message: z.string().min(1),
  wardrobe: z.array(z.any()).optional(),
  profile: z
    .object({
      name: z.string().optional(),
      city: z.string().optional(),
      stylePreferences: z.array(z.string()).optional(),
      favoriteColors: z.array(z.string()).optional(),
    })
    .optional(),
  savedOutfits: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        items: z.array(z.object({ source: z.string(), id: z.string() })),
      })
    )
    .optional(),
});

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const ctx: AgentContext = {
    wardrobe: (body.data.wardrobe ?? []) as AgentContext["wardrobe"],
    profile: body.data.profile ?? {},
    savedOutfits: body.data.savedOutfits,
  };

  try {
    const { finalText, trace } = await runStylistCrew(body.data.message, ctx);
    return NextResponse.json({ reply: finalText, trace });
  } catch (err) {
    console.error("assistant error", err);
    const user = explainClaudeError(err);
    return NextResponse.json({ reply: user, trace: [] }, { status: 200 });
  }
}

function explainClaudeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "Claude rejected the API key. Check ANTHROPIC_API_KEY in .env.local.";
  }
  if (err instanceof Anthropic.PermissionDeniedError) {
    return "The Claude API key doesn't have permission for this model. Create a new key at console.anthropic.com.";
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "Claude rate limit reached. Please wait a moment and try again.";
  }
  if (err instanceof Anthropic.BadRequestError) {
    return "The request to Claude was rejected. This is usually a bug on our side; please try again.";
  }
  if (err instanceof Anthropic.InternalServerError) {
    return "Claude is temporarily unavailable. The retry cascade exhausted — please try again.";
  }
  return "The stylist crew hit an error — check the server logs.";
}
