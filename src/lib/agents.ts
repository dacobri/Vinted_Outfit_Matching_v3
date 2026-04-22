import Anthropic from "@anthropic-ai/sdk";
import { semanticSearch } from "./embeddings";
import { fetchWeather } from "./weather";
import { searchCatalog, getCatalogItem } from "./catalog";
import type { WardrobeItem } from "./types";
import { getClaude, MODEL_CRITIC, MODEL_STYLIST, MODEL_SYNTH } from "./claude";

export interface AgentContext {
  wardrobe: WardrobeItem[];
  profile: {
    name?: string;
    city?: string;
    gender?: string;
    sizes?: Record<string, string>;
    stylePreferences?: string[];
    favoriteColors?: string[];
  };
  savedOutfits?: Array<{ id: string; name: string; items: Array<{ source: string; id: string }> }>;
}

// Maps profile.gender to catalog-gender filter values. "Unisex" / Non-binary /
// unspecified → don't filter (let the user see everything).
const GENDER_HARD_FILTER: Record<string, string[] | null> = {
  Men: ["Men", "Unisex", "Boys"],
  Women: ["Women", "Unisex", "Girls"],
  Unisex: null,
  "Non-binary": null,
  "Prefer not to say": null,
};

export interface AgentTrace {
  agent: "Stylist" | "Critic" | "Final";
  model?: string;
  toolCalls?: Array<{ name: string; args: unknown; result?: unknown }>;
  output: string;
}

// ---------- Tool implementations ----------

async function tool_weather(args: { city?: string; forecast_days?: number }, ctx: AgentContext) {
  const city = args.city ?? ctx.profile.city ?? "Barcelona";
  const w = await fetchWeather(city);
  return w ?? { error: "weather_unavailable", city };
}

function tool_search_wardrobe(
  args: { query?: string; category?: string; color?: string; occasion?: string; season?: string },
  ctx: AgentContext
) {
  const q = (args.query ?? "").toLowerCase();
  const res = ctx.wardrobe.filter((it) => {
    const hay = `${it.name ?? ""} ${it.category} ${it.color ?? ""} ${it.material ?? ""} ${it.season ?? ""} ${it.occasion ?? ""}`.toLowerCase();
    const matchQ = !q || hay.includes(q);
    const matchC = !args.category || String(it.category).toLowerCase() === args.category.toLowerCase();
    const matchColor = !args.color || (it.color ?? "").toLowerCase().includes(args.color.toLowerCase());
    const matchOcc = !args.occasion || String(it.occasion ?? "").toLowerCase().includes(args.occasion.toLowerCase());
    const matchSea = !args.season || String(it.season ?? "").toLowerCase().includes(args.season.toLowerCase());
    return matchQ && matchC && matchColor && matchOcc && matchSea;
  });
  return res.slice(0, 10).map((x) => ({
    id: x.id,
    name: x.name,
    category: x.category,
    color: x.color,
    season: x.season,
    occasion: x.occasion,
  }));
}

async function tool_search_catalog(
  args: { query: string; limit?: number; max_price?: number; gender?: string },
  ctx: AgentContext
) {
  const limit = Math.min(args.limit ?? 6, 12);
  const results = await semanticSearch(args.query, limit * 3);
  // Hard gender filter: agent-supplied > profile-inferred > none.
  const effectiveGender = args.gender ?? ctx.profile.gender;
  const allow = effectiveGender ? GENDER_HARD_FILTER[effectiveGender] : null;
  const filtered = results.filter((it) => {
    if (args.max_price && it.price && it.price > args.max_price) return false;
    if (allow && it.gender && !allow.includes(it.gender)) return false;
    return true;
  });
  return filtered.slice(0, limit).map((it) => ({
    id: it.id,
    title: it.title,
    price: it.price,
    color: it.color,
    gender: it.gender,
    category: it.category,
    subcategory: it.subcategory,
  }));
}

function tool_keyword_catalog(args: { query: string; limit?: number }, ctx: AgentContext) {
  const limit = Math.min(args.limit ?? 6, 12);
  const results = searchCatalog(args.query, limit * 3);
  const allow = ctx.profile.gender ? GENDER_HARD_FILTER[ctx.profile.gender] : null;
  const filtered = allow
    ? results.filter((it) => !it.gender || allow.includes(it.gender))
    : results;
  return filtered
    .slice(0, limit)
    .map((it) => ({ id: it.id, title: it.title, price: it.price, color: it.color, gender: it.gender }));
}

function tool_get_item(args: { id: string }) {
  return getCatalogItem(args.id) ?? { error: "not_found" };
}

function tool_get_saved_outfits(_args: Record<string, never>, ctx: AgentContext) {
  return {
    outfits: (ctx.savedOutfits ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      item_ids: o.items.map((i) => i.id),
    })),
    count: (ctx.savedOutfits ?? []).length,
  };
}

// save_outfit is intentionally stubbed on the server — real persistence is
// client-side (localStorage). The agent's call is observed in the trace,
// rendered back to the user in the chat UI, and the UI offers an explicit
// "Save" affordance to avoid silent writes.
function tool_save_outfit(args: { name: string; item_ids: string[]; occasion?: string; season?: string }) {
  return {
    success: true,
    outfit: {
      id: Math.random().toString(36).slice(2, 10),
      name: args.name,
      item_ids: args.item_ids,
      occasion: args.occasion,
      season: args.season,
      client_side_save_required: true,
    },
  };
}

// ---------- Tool schema (Anthropic format) ----------

const TOOLS: Anthropic.Tool[] = [
  {
    name: "get_weather",
    description:
      "Get weather conditions for a city using Open-Meteo (free, no API key). Use when the user asks about today, a specific day, a trip, or when the outfit decision depends on temperature or precipitation. Supports a forecast_days parameter up to 14 days.",
    input_schema: {
      type: "object",
      properties: {
        city: { type: "string", description: "City name, e.g. Barcelona" },
        forecast_days: { type: "integer", description: "1–14; default 1 (today only)" },
      },
    },
  },
  {
    name: "search_wardrobe",
    description:
      "Search the user's personal wardrobe. ALWAYS call this FIRST for outfit recommendations before reaching for the catalog.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string" },
        category: {
          type: "string",
          description: "top | bottom | outerwear | dress | shoes | accessory | bag",
        },
        color: { type: "string" },
        occasion: { type: "string", description: "casual | work | formal | sport | evening" },
        season: { type: "string", description: "spring | summer | autumn | winter | all" },
      },
    },
  },
  {
    name: "search_catalog",
    description:
      "Semantic (embedding-based) search over the 44K-item Vinted catalog. Use ONLY when the user explicitly asks to shop/buy or when the wardrobe cannot fulfil the request.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "integer", description: "1..12" },
        max_price: { type: "number", description: "Maximum price in EUR" },
        gender: { type: "string" },
      },
      required: ["query"],
    },
  },
  {
    name: "keyword_catalog",
    description: "Exact keyword search over the catalog. Useful as a fallback when semantic returns noise.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string" }, limit: { type: "integer" } },
      required: ["query"],
    },
  },
  {
    name: "get_item",
    description: "Retrieve a catalog item by id.",
    input_schema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    },
  },
  {
    name: "get_saved_outfits",
    description: "Retrieve all outfits the user has previously saved.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "save_outfit",
    description:
      "Propose that an outfit be saved to the user's library. The client renders a confirmation UI; the agent should only call this once it has concrete item_ids.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        item_ids: { type: "array", items: { type: "string" } },
        occasion: { type: "string" },
        season: { type: "string" },
      },
      required: ["name", "item_ids"],
    },
  },
];

async function dispatchTool(
  name: string,
  args: Record<string, unknown>,
  ctx: AgentContext
): Promise<unknown> {
  switch (name) {
    case "get_weather":
      return await tool_weather(args as { city?: string; forecast_days?: number }, ctx);
    case "search_wardrobe":
      return tool_search_wardrobe(args as Parameters<typeof tool_search_wardrobe>[0], ctx);
    case "search_catalog":
      return await tool_search_catalog(
        args as { query: string; limit?: number; max_price?: number; gender?: string },
        ctx
      );
    case "keyword_catalog":
      return tool_keyword_catalog(args as { query: string; limit?: number }, ctx);
    case "get_item":
      return tool_get_item(args as { id: string });
    case "get_saved_outfits":
      return tool_get_saved_outfits({} as Record<string, never>, ctx);
    case "save_outfit":
      return tool_save_outfit(args as { name: string; item_ids: string[]; occasion?: string; season?: string });
    default:
      return { error: "unknown_tool", name };
  }
}

// ---------- Helpers ----------

function extractText(message: Anthropic.Message): string {
  const parts: string[] = [];
  for (const block of message.content) {
    if (block.type === "text") parts.push(block.text);
  }
  return parts.join("\n").trim();
}

async function callWithRetry(
  client: Anthropic,
  params: Anthropic.MessageCreateParamsNonStreaming
): Promise<Anthropic.Message> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return (await client.messages.create(params)) as Anthropic.Message;
    } catch (err) {
      lastErr = err;
      if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.InternalServerError) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function runAgent({
  client,
  model,
  system,
  userTurns,
  ctx,
  maxRounds = 3,
  tools = TOOLS,
}: {
  client: Anthropic;
  model: string;
  system: string;
  userTurns: Anthropic.MessageParam[];
  ctx: AgentContext;
  maxRounds?: number;
  tools?: Anthropic.Tool[] | undefined;
}): Promise<{ text: string; toolCalls: AgentTrace["toolCalls"] }> {
  const messages: Anthropic.MessageParam[] = [...userTurns];
  const toolCalls: NonNullable<AgentTrace["toolCalls"]> = [];

  for (let round = 0; round < maxRounds; round++) {
    const response = await callWithRetry(client, {
      model,
      max_tokens: 2048,
      system,
      tools,
      messages,
    });

    if (response.stop_reason !== "tool_use") {
      return { text: extractText(response), toolCalls };
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type === "tool_use") {
        const output = await dispatchTool(block.name, block.input as Record<string, unknown>, ctx);
        toolCalls.push({ name: block.name, args: block.input, result: output });
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: typeof output === "string" ? output : JSON.stringify(output),
        });
      }
    }
    messages.push({ role: "user", content: toolResults });
  }

  // Force final prose answer without tools
  const final = await callWithRetry(client, {
    model,
    max_tokens: 1024,
    system,
    messages,
  });
  return { text: extractText(final), toolCalls };
}

// ---------- Multi-agent crew ----------

export async function runStylistCrew(
  userMessage: string,
  ctx: AgentContext
): Promise<{ finalText: string; trace: AgentTrace[] }> {
  const client = getClaude();
  const trace: AgentTrace[] = [];

  if (!client) {
    return {
      finalText:
        "⚠️ Claude API key not configured. Set ANTHROPIC_API_KEY in .env.local and restart the server.",
      trace,
    };
  }

  const wardrobeSummary = ctx.wardrobe.length
    ? `${ctx.wardrobe.length} items across categories [${Array.from(new Set(ctx.wardrobe.map((w) => w.category))).join(", ")}]`
    : "empty wardrobe";

  // Build a human-readable profile summary that's injected into every agent's
  // system prompt. `gender` is enforced as a HARD filter by the tools; prefs
  // and favourite colours are soft preferences the stylist is expected to bias
  // toward but not obey blindly.
  const p = ctx.profile;
  const genderLine = p.gender && p.gender !== "Prefer not to say"
    ? `Gender: ${p.gender}. The catalog search tools ALREADY apply a hard filter on this — do not suggest items from the wrong gender department.`
    : `Gender: not specified. Keep suggestions gender-neutral or unisex where possible.`;
  const stylesLine = p.stylePreferences?.length
    ? `Style preferences: ${p.stylePreferences.join(", ")}.`
    : "";
  const coloursLine = p.favoriteColors?.length
    ? `Favourite colours: ${p.favoriteColors.join(", ")}. Lightly bias catalog picks toward these when there's no other reason to choose otherwise.`
    : "";
  const sizesLine = p.sizes
    ? `Sizes: top ${p.sizes.top ?? "—"}, bottom ${p.sizes.bottom ?? "—"}, shoes ${p.sizes.shoes ?? "—"}.`
    : "";
  const cityLine = p.city ? `Based in ${p.city}.` : "";

  const profileContext = [
    `USER PREFERENCES (always respect these):`,
    genderLine,
    stylesLine,
    coloursLine,
    sizesLine,
    cityLine,
    "",
    `Wardrobe: ${wardrobeSummary}.`,
    "",
    `Render rule: reference items inline with [WARDROBE_ITEM:<id>] or [CATALOG_ITEM:<id>] so the UI can attach product cards.`,
  ]
    .filter(Boolean)
    .join("\n");

  const userTurn: Anthropic.MessageParam = { role: "user", content: userMessage };

  const stylist = await runAgent({
    client,
    model: MODEL_STYLIST,
    system: `You are the STYLIST agent in a multi-agent fashion crew. Draft an outfit recommendation combining the user's existing wardrobe and the Vinted catalog.
${profileContext}
Always try to use what the user already owns before suggesting new purchases. Call get_weather when the weather is relevant. Output 3-6 lines; include item ids (WARDROBE_ITEM:<id> or CATALOG_ITEM:<id>) when referencing pieces.`,
    userTurns: [userTurn],
    ctx,
  });
  trace.push({
    agent: "Stylist",
    model: MODEL_STYLIST,
    toolCalls: stylist.toolCalls,
    output: stylist.text,
  });

  // Merged Trend + Budget pass on a smaller, faster model. Produces a short
  // combined critique: (a) anything dated for the current season + ≤2
  // catalog alts, (b) flag if total >€150 + cheaper alt via keyword search.
  const critic = await runAgent({
    client,
    model: MODEL_CRITIC,
    system: `You are the CRITIC agent — you wear two hats in one pass:

1) TREND CHECK: flag any piece that looks dated or off-trend for the current season. Propose at most 2 catalog alternatives using search_catalog.
2) BUDGET CHECK: estimate total catalog spend. If it looks above €150, flag it and propose at most 1 cheaper equivalent via keyword_catalog.

${profileContext}

Output 3-5 short lines total across both concerns. Be pragmatic — skip sections that don't apply (e.g. outfits built entirely from the wardrobe have no budget issue). Do NOT invent new outfit pieces; only suggest swaps for items the Stylist already mentioned.`,
    userTurns: [
      { role: "user", content: `User request: ${userMessage}\n\nStylist draft:\n${stylist.text}` },
    ],
    ctx,
    maxRounds: 2,
  });
  trace.push({
    agent: "Critic",
    model: MODEL_CRITIC,
    toolCalls: critic.toolCalls,
    output: critic.text,
  });

  const synth = await runAgent({
    client,
    model: MODEL_SYNTH,
    system: `You are the FINAL synthesizer. Merge the stylist brief and the critic's notes into one coherent user-facing reply.

STRICT FORMAT — every deviation breaks the UI renderer:
1) Line 1: one-sentence headline. No markers on this line.
2) 3-6 bullet lines. Each bullet MUST follow this exact shape (literal • and space):
     • <short description> — <TOKEN>
   where <TOKEN> is EXACTLY one of:
     WARDROBE_ITEM:<id>     (for items from the user's wardrobe)
     CATALOG_ITEM:<id>      (for items from the Vinted catalog)
   Tokens are UPPERCASE with an underscore separator and a literal colon before the id. No spaces inside the token. Include ONE token per bullet.
   Do NOT write "wardrobe:<id>" or "catalog:<id>" — those are rejected by the renderer.
3) Last line: one-sentence "why it works" rationale. Mention weather when relevant. No markers on this line.

RULES:
- Use only ids that appeared in the earlier agents' outputs — never invent ids.
- Do not wrap the response in a code block or quotes.
- Keep the whole reply under 10 lines.

Example of a correct reply:
Smart casual for 20°C Barcelona — keeps you polished and airy.
• White oxford shirt for crisp lines — WARDROBE_ITEM:191537ca
• Beige chinos for warmth-neutral contrast — WARDROBE_ITEM:5c131396
• Black leather sneakers to keep it relaxed — WARDROBE_ITEM:b79782d7
• Brown suede loafers as a €14 upgrade — CATALOG_ITEM:44817
Why it works: navy-and-beige reads timeless, breathable for 20°C.`,
    userTurns: [
      {
        role: "user",
        content: `User request: ${userMessage}

Stylist:
${stylist.text}

Critic notes (trend + budget):
${critic.text}`,
      },
    ],
    ctx,
    maxRounds: 1,
  });
  trace.push({ agent: "Final", model: MODEL_SYNTH, output: synth.text });

  return { finalText: synth.text, trace };
}
