import fs from "node:fs";
import path from "node:path";
import type { CatalogItem } from "./types";

let cache: CatalogItem[] | null = null;

function parseCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (c === "," && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  out.push(cur);
  return out;
}

export function loadCatalog(): CatalogItem[] {
  if (cache) return cache;

  const file = path.join(process.cwd(), "src", "data", "vinted_catalog.csv");
  if (!fs.existsSync(file)) {
    cache = [];
    return cache;
  }

  const raw = fs.readFileSync(file, "utf-8");
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const header = parseCsvRow(lines[0]);
  const idx = (key: string) => header.indexOf(key);

  const items: CatalogItem[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvRow(lines[i]);
    if (cols.length < header.length) continue;
    const id = cols[idx("id")];
    if (!id) continue;
    const gender = cols[idx("gender")] || undefined;
    const articleType = cols[idx("articleType")] || undefined;
    const usage = cols[idx("usage")] || undefined;
    const season = cols[idx("season")] || undefined;
    const seller = cols[idx("seller")] || undefined;
    items.push({
      id,
      title: cols[idx("productDisplayName")] ?? "",
      brand: seller,
      seller,
      price: Number(cols[idx("price")]) || undefined,
      category: cols[idx("masterCategory")] ?? undefined,
      subcategory: cols[idx("subCategory")] ?? undefined,
      articleType,
      color: cols[idx("baseColour")] ?? undefined,
      condition: cols[idx("condition")] ?? undefined,
      gender,
      usage,
      season,
      description: [gender, articleType, usage, season].filter(Boolean).join(" · "),
    });
  }
  cache = items;
  return cache;
}

export function searchCatalog(query: string, limit = 24): CatalogItem[] {
  const items = loadCatalog();
  if (!query?.trim()) return items.slice(0, limit);
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const scored = items
    .map((item) => {
      const hay =
        `${item.title} ${item.brand ?? ""} ${item.category ?? ""} ${item.subcategory ?? ""} ${item.color ?? ""} ${item.description ?? ""}`.toLowerCase();
      const score = tokens.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
      return { item, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.item);
}

export function getCatalogItem(id: string): CatalogItem | undefined {
  return loadCatalog().find((x) => x.id === id);
}

export function catalogStats() {
  const items = loadCatalog();
  const categories = new Map<string, number>();
  const colors = new Map<string, number>();
  for (const item of items) {
    if (item.category) categories.set(item.category, (categories.get(item.category) ?? 0) + 1);
    if (item.color) colors.set(item.color, (colors.get(item.color) ?? 0) + 1);
  }
  return {
    total: items.length,
    categories: Array.from(categories.entries()).sort((a, b) => b[1] - a[1]),
    colors: Array.from(colors.entries()).sort((a, b) => b[1] - a[1]),
  };
}
