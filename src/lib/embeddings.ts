import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "./catalog";
import type { CatalogItem } from "./types";

let pipelinePromise: Promise<unknown> | null = null;

async function getPipeline() {
  if (!pipelinePromise) {
    pipelinePromise = import("@xenova/transformers").then(async ({ pipeline, env }) => {
      // allow model download at runtime
      env.allowLocalModels = false;
      return pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
    });
  }
  return pipelinePromise;
}

export async function embedText(text: string): Promise<Float32Array> {
  const pipe = (await getPipeline()) as (
    t: string,
    opts: { pooling: string; normalize: boolean }
  ) => Promise<{ data: Float32Array }>;
  const out = await pipe(text, { pooling: "mean", normalize: true });
  return out.data;
}

interface CatalogIndex {
  ids: string[];
  dim: number;
  vectors: Float32Array; // flat [ids.length * dim]
}

let indexCache: CatalogIndex | null = null;

function indexPath() {
  return path.join(process.cwd(), "src", "data", "catalog_embeddings.bin");
}

function metaPath() {
  return path.join(process.cwd(), "src", "data", "catalog_embeddings.meta.json");
}

export function catalogIndexExists(): boolean {
  return fs.existsSync(indexPath()) && fs.existsSync(metaPath());
}

export async function loadCatalogIndex(): Promise<CatalogIndex | null> {
  if (indexCache) return indexCache;
  if (!catalogIndexExists()) return null;
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath(), "utf-8")) as { ids: string[]; dim: number };
    const buf = fs.readFileSync(indexPath());
    const vectors = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
    indexCache = { ids: meta.ids, dim: meta.dim, vectors };
    return indexCache;
  } catch (err) {
    console.warn("loadCatalogIndex failed", err);
    return null;
  }
}

export async function semanticSearch(query: string, topK = 12): Promise<CatalogItem[]> {
  const index = await loadCatalogIndex();
  const items = loadCatalog();
  if (!index) {
    // fallback to keyword search if no index is built yet
    const { searchCatalog } = await import("./catalog");
    return searchCatalog(query, topK);
  }
  const qvec = await embedText(query);
  const { ids, dim, vectors } = index;
  const scores: Array<[number, number]> = [];
  for (let i = 0; i < ids.length; i++) {
    let dot = 0;
    const off = i * dim;
    for (let d = 0; d < dim; d++) dot += qvec[d] * vectors[off + d];
    scores.push([dot, i]);
  }
  scores.sort((a, b) => b[0] - a[0]);
  const topIds = new Set(scores.slice(0, topK).map(([, i]) => ids[i]));
  const map = new Map(items.map((x) => [x.id, x]));
  const ordered = scores
    .slice(0, topK)
    .map(([, i]) => ids[i])
    .map((id) => map.get(id))
    .filter((x): x is CatalogItem => Boolean(x));
  if (ordered.length) return ordered;
  // final fallback
  return items.filter((x) => topIds.has(x.id)).slice(0, topK);
}

export function describeItem(it: CatalogItem): string {
  return [it.title, it.brand, it.category, it.subcategory, it.color, it.description]
    .filter(Boolean)
    .join(" · ");
}
