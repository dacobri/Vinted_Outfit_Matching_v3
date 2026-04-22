/**
 * Offline catalog embedding script.
 * Produces src/data/catalog_embeddings.bin + catalog_embeddings.meta.json
 * Usage: npm run embed-catalog  [--limit=2000]
 */
import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "../src/lib/catalog";
import { embedText, describeItem } from "../src/lib/embeddings";

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : undefined;

  const items = loadCatalog();
  const subset = limit ? items.slice(0, limit) : items;
  console.log(`[embed] ${subset.length} items to embed`);

  const dim = 384; // all-MiniLM-L6-v2
  const flat = new Float32Array(subset.length * dim);
  const ids: string[] = [];
  const start = Date.now();

  for (let i = 0; i < subset.length; i++) {
    const it = subset[i];
    const vec = await embedText(describeItem(it));
    flat.set(vec, i * dim);
    ids.push(it.id);
    if (i % 250 === 0) {
      const rate = ((Date.now() - start) / (i + 1)).toFixed(1);
      console.log(`[embed] ${i}/${subset.length} (${rate} ms/item)`);
    }
  }

  const dataDir = path.join(process.cwd(), "src", "data");
  fs.writeFileSync(path.join(dataDir, "catalog_embeddings.bin"), Buffer.from(flat.buffer));
  fs.writeFileSync(
    path.join(dataDir, "catalog_embeddings.meta.json"),
    JSON.stringify({ ids, dim }, null, 0)
  );
  console.log(`[embed] wrote ${subset.length} vectors (dim=${dim})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
