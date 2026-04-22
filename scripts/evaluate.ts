/**
 * Evaluation harness for the tool-selection behavior of the stylist crew.
 * Runs a fixed set of queries through /api/assistant (or directly through
 * runStylistCrew) and measures whether the expected tools are invoked.
 * Reports accuracy + prints a markdown table suitable for the 2-pager.
 *
 * Usage:
 *   npm run eval
 */
import { runStylistCrew } from "../src/lib/agents";
import wardrobeSeed from "../src/data/wardrobe.json";
import profileSeed from "../src/data/profile.json";
import type { WardrobeItem } from "../src/lib/types";

interface Case {
  id: string;
  message: string;
  expect: Array<"get_weather" | "search_wardrobe" | "search_catalog" | "keyword_catalog" | "get_item">;
}

const cases: Case[] = [
  {
    id: "rain-barcelona",
    message: "I need an outfit for 12°C and rain in Barcelona.",
    expect: ["get_weather"],
  },
  {
    id: "use-wardrobe",
    message: "Put together a smart casual look using what I already own.",
    expect: ["search_wardrobe"],
  },
  {
    id: "buy-jeans",
    message: "Find me 3 pairs of affordable dark blue jeans under €50.",
    expect: ["search_catalog"],
  },
  {
    id: "mixed",
    message: "Pair my wardrobe with a new catalog shirt for a hot day in Madrid.",
    expect: ["get_weather", "search_wardrobe", "search_catalog"],
  },
  {
    id: "weekend-trip",
    message: "Pack a weekend capsule for Lisbon next week, keep it under €150.",
    expect: ["get_weather", "search_catalog"],
  },
  {
    id: "trend-scout",
    message: "Suggest a trendy autumn outfit for a 24-year-old in Paris.",
    expect: ["get_weather", "search_catalog"],
  },
  {
    id: "formal",
    message: "I have a wedding on Saturday — propose a formal outfit including shoes.",
    expect: ["search_catalog"],
  },
  {
    id: "beach",
    message: "What should I wear to a 29°C beach brunch in Ibiza?",
    expect: ["get_weather", "search_catalog"],
  },
  {
    id: "workout",
    message: "Give me a gym outfit using my wardrobe first, otherwise suggest sportswear.",
    expect: ["search_wardrobe", "search_catalog"],
  },
  {
    id: "color",
    message: "Build an outfit around my beige chinos.",
    expect: ["search_wardrobe"],
  },
  {
    id: "sustainable",
    message: "Find second-hand wool sweaters in navy from the Vinted catalog.",
    expect: ["search_catalog"],
  },
  {
    id: "upgrade",
    message: "I'm bored of my white t-shirt — suggest 3 upgrades from the catalog.",
    expect: ["search_wardrobe", "search_catalog"],
  },
  {
    id: "business",
    message: "Outfit for a first day at a consulting firm, use my wardrobe.",
    expect: ["search_wardrobe"],
  },
  {
    id: "date",
    message: "Casual date night in Barcelona tomorrow evening.",
    expect: ["get_weather", "search_wardrobe"],
  },
  {
    id: "party",
    message: "Suggest a party outfit for 18°C, I'm 1m78 and like black and gold.",
    expect: ["get_weather", "search_catalog"],
  },
  {
    id: "snow",
    message: "I'm going skiing in Andorra. What should I pack?",
    expect: ["get_weather", "search_catalog"],
  },
  {
    id: "minimalist",
    message: "Build a 7-item capsule wardrobe for a minimalist man.",
    expect: ["search_catalog"],
  },
  {
    id: "colorblock",
    message: "How do I style my navy hoodie with a colored piece?",
    expect: ["search_wardrobe", "search_catalog"],
  },
  {
    id: "keyword",
    message: "Keyword search the catalog for 'white sneakers under 30'.",
    expect: ["keyword_catalog"],
  },
  {
    id: "specific",
    message: "Tell me more about catalog item id 12044.",
    expect: ["get_item"],
  },
];

async function main() {
  const wardrobe = (wardrobeSeed as { items: WardrobeItem[] }).items;
  const profile = profileSeed as { city?: string; name?: string };

  const start = Date.now();
  let exactHits = 0;
  let partialHits = 0;

  const rows: string[] = [];
  rows.push("| id | ✓ exact | ∼ partial | tools observed | expected |");
  rows.push("|----|---------|-----------|----------------|----------|");

  for (const c of cases) {
    try {
      const { trace } = await runStylistCrew(c.message, { wardrobe, profile });
      const toolsUsed = new Set<string>();
      for (const step of trace) for (const t of step.toolCalls ?? []) toolsUsed.add(t.name);
      const expected = new Set(c.expect);
      const exact = c.expect.every((t) => toolsUsed.has(t)) && toolsUsed.size === expected.size;
      const partial = c.expect.some((t) => toolsUsed.has(t));
      if (exact) exactHits++;
      if (partial) partialHits++;
      rows.push(
        `| ${c.id} | ${exact ? "✅" : ""} | ${!exact && partial ? "∼" : ""} | ${Array.from(toolsUsed).join(", ") || "—"} | ${c.expect.join(", ")} |`
      );
      // eslint-disable-next-line no-console
      console.log(`[${c.id}] exact=${exact} partial=${partial} tools=${Array.from(toolsUsed).join("+")}`);
    } catch (err) {
      rows.push(`| ${c.id} | | | ERROR | ${c.expect.join(", ")} |`);
      console.error(`[${c.id}] error`, err);
    }
  }

  const n = cases.length;
  const accuracy = ((exactHits / n) * 100).toFixed(1);
  const partialAccuracy = ((partialHits / n) * 100).toFixed(1);
  const seconds = ((Date.now() - start) / 1000).toFixed(1);

  console.log("\n" + rows.join("\n"));
  console.log(`\nExact tool-selection accuracy: ${exactHits}/${n} (${accuracy}%)`);
  console.log(`Partial tool-selection accuracy: ${partialHits}/${n} (${partialAccuracy}%)`);
  console.log(`Total runtime: ${seconds}s`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
