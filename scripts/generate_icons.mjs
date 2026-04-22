import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "public");

function svg(size) {
  const pad = Math.round(size * 0.14);
  const rx = Math.round(size * 0.22); // rounded square for maskable
  const fontSize = Math.round(size * 0.34);
  const subSize = Math.round(size * 0.1);
  const cy = Math.round(size * 0.58);
  const subY = Math.round(size * 0.82);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#09b1aa"/>
      <stop offset="100%" stop-color="#0b5a58"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="${Math.round(size * 0.015)}"/>
    </filter>
  </defs>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${rx}" ry="${rx}" fill="url(#bg)"/>
  <!-- Simple hanger mark -->
  <g stroke="rgba(255,255,255,0.18)" stroke-width="${Math.max(2, Math.round(size * 0.018))}" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M ${size * 0.28} ${size * 0.34} Q ${size * 0.5} ${size * 0.2} ${size * 0.72} ${size * 0.34}" />
    <path d="M ${size * 0.5} ${size * 0.2} L ${size * 0.5} ${size * 0.3}" />
  </g>
  <text x="50%" y="${cy}" fill="white" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="${fontSize}" font-weight="800" text-anchor="middle" dominant-baseline="middle" letter-spacing="-2">OM</text>
  <text x="50%" y="${subY}" fill="rgba(255,255,255,0.85)" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="${subSize}" font-weight="600" text-anchor="middle" letter-spacing="${Math.round(size * 0.01)}">OUTFIT · V3</text>
</svg>`;
}

async function render(size, name) {
  const buffer = Buffer.from(svg(size));
  const out = join(outDir, name);
  await sharp(buffer).png({ compressionLevel: 9 }).toFile(out);
  console.log(`wrote ${out} (${size}x${size})`);
}

await render(192, "icon-192.png");
await render(512, "icon-512.png");

// Also an apple touch icon at 180x180 (iOS default).
await render(180, "apple-touch-icon.png");

// Favicon at 32x32 for browser tabs (kept as PNG — Next.js serves it fine).
await render(32, "favicon-32.png");

console.log("done");
