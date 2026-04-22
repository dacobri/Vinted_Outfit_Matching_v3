import Anthropic from "@anthropic-ai/sdk";

export function getClaude(): Anthropic | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return new Anthropic({ apiKey });
}

// Per-role model fleet. Opus for creative judgement (Stylist) and vision
// (tagging); Haiku for short critique-style output that still needs tool
// calls (Critic merges Trend + Budget); Sonnet for the final format-strict
// synthesis pass. See the model-swap recommendation in REPORT for the
// latency / cost rationale.
export const MODEL_STYLIST = "claude-opus-4-7";
export const MODEL_CRITIC = "claude-haiku-4-5";
export const MODEL_SYNTH = "claude-sonnet-4-6";
export const MODEL_VISION = "claude-opus-4-7";

// Back-compat export — the outfit scorer reads this.
export const MODEL = MODEL_STYLIST;

export type ClaudeClient = Anthropic;
export { Anthropic };
