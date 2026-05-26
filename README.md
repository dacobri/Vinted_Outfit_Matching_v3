# AI Stylist — Vinted Outfit Match

An AI-powered wardrobe and styling app: photograph your clothes, get outfit recommendations from a three-agent Claude crew, and preview looks with virtual try-on — all over a 44,425-item Vinted catalog.

This is the most complete of three iterations, rebuilt from earlier Streamlit prototypes into a Next.js 14 Progressive Web App wrapped in an iPhone frame on desktop. Background removal runs on device with WebGPU ONNX inference, and the original single-agent stylist has been replaced with a three-agent Claude crew backed by embedding search over the catalog.

## Live demo

The deployed Vercel URL is linked in the **About** section of this GitHub repository (top-right of the repo page).

## Feature overview

| Area | Description |
|------|-------------|
| **PWA shell** | Installable Next.js 14 App Router app — manifest, service worker (`@ducanh2912/next-pwa`), bottom tab navigation pinned via `100dvh` flex layout, edge-to-edge on mobile, iPhone frame on desktop. |
| **Onboarding** | First-visit welcome screen, purpose-built spotlight tour that auto-starts on entry, skip-at-any-point (× / Escape / overlay tap) + "Tour" re-run button on Home. |
| **Closet (upload flow)** | `@imgly/background-removal` runs U²-Net ONNX on WebGPU in the browser to strip the background in under a second; **Claude Vision (Opus 4.7)** on the server extracts attributes via a JSON-schema constrained prompt; the garment is saved to `localStorage`. Manual entry form available too. |
| **Closet (wardrobe + outfits)** | Sub-tabs for Wardrobe and My Outfits. Garment detail page with Match / Build-outfit tabs and a scope selector (catalog vs your wardrobe). Save outfits from the detail page or from the stylist's reply. |
| **Browse & Match** | Semantic search (sentence-transformer embeddings) with keyword fallback, filter sheet (gender · multi-select seasons · min/max price) and sort by price. Catalog item detail with Match and Bundle tabs plus cart / wishlist / stylist / try-on actions. |
| **Stylist — three-agent Claude crew** | A **Stylist** agent on `claude-opus-4-7` drafts; a merged **Critic** on `claude-haiku-4-5` folds trend-checking and budget review into one pass; a **Synthesiser** on `claude-sonnet-4-6` enforces the strict output format the UI parses into inline product cards. Five tools are wired in: `get_weather`, `search_wardrobe`, `search_catalog`, `keyword_catalog`, `get_item`, `get_saved_outfits`, `save_outfit`. Full agent trace is inspectable in the UI. Chat persists across navigation via localStorage. |
| **Virtual try-on** | Server-side integration with **Fal.ai FASHN v1.6** (`fal-ai/fashn/tryon/v1.6`). ~10–15 s end-to-end. Selfie persists locally (downscaled to 768-px JPEG before upload); wardrobe garments converted to base64 data URLs client-side since Fal cannot fetch localhost URLs; catalog garments use their public Cloudinary URL directly. |
| **Cart, Wishlist, Calendar** | localStorage-backed stores with live badge counts in the bottom nav. Wishlist supports items and wishlisted outfits with a Move-to-cart action. Calendar assigns saved outfits to specific dates. |
| **Profile → AI** | Gender, sizes, style preferences, favourite colours and city are injected into every Stylist agent's system prompt and enforced at the tool level. The catalog search tools apply a **gender hard filter** intersected with the seed item's gender so cross-gender mismatches cannot leak into recommendations. |

## Tech stack

| Layer | Tools | Rationale |
|-------|-------|-----------|
| Front-end | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS | Mobile-first, component-based, API routes for server logic, PWA support out of the box. |
| PWA | `@ducanh2912/next-pwa`, Workbox | Installable + offline shell. |
| On-device ML | `@imgly/background-removal` (ONNX Runtime Web + WebGPU) | Zero server cost, faster than rembg, images never leave the device. |
| Embeddings | `@xenova/transformers` running `Xenova/all-MiniLM-L6-v2` in Node | 384-dim vectors, ~65 MB on disk for the 44K catalog, cosine search in under 100 ms without an external vector DB. |
| LLM backend | **Anthropic Claude** via `@anthropic-ai/sdk` — Opus 4.7 (stylist + vision), Haiku 4.5 (critic), Sonnet 4.6 (synthesiser) | Per-role model fleet so the expensive model is only used where creative judgement matters. See `src/lib/claude.ts`. |
| Weather | Open-Meteo | Keyless. |
| Virtual try-on | Fal.ai FASHN v1.6 queue API | Fastest public try-on model at its resolution (864×1296) as of April 2026; ~$0.075 per run. |
| Validation | `zod` | Runtime validation on every API boundary. |

## Project structure

```
Vinted_Outfit_Matching_v3/
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # Root shell (100dvh flex) + TourProvider + iPhone frame + BottomNav
│   │   ├── page.tsx                   # Home: weather, stats, shortcuts, Today's outfit card
│   │   ├── welcome/page.tsx           # First-visit landing + "Let's get started"
│   │   ├── wardrobe/
│   │   │   ├── page.tsx               # Wardrobe grid + filters + upload dialog
│   │   │   ├── [id]/page.tsx          # Garment detail: Match + Bundle + scope selector
│   │   │   └── outfits/page.tsx       # My Outfits sub-tab
│   │   ├── catalog/
│   │   │   ├── page.tsx               # Search + filter sheet + sort
│   │   │   └── [id]/page.tsx          # Item detail: Match + Bundle + cart/wishlist/try-on
│   │   ├── assistant/page.tsx         # Stylist chat with trace + persistence
│   │   ├── cart/page.tsx
│   │   ├── wishlist/page.tsx
│   │   ├── profile/page.tsx
│   │   ├── more/page.tsx              # Cart · Wishlist · Try-on · Calendar · Profile
│   │   ├── calendar/page.tsx
│   │   ├── tryon/page.tsx             # Virtual try-on (selfie + garment picker)
│   │   └── api/
│   │       ├── weather/route.ts       # Open-Meteo proxy
│   │       ├── tag-garment/route.ts   # Claude Vision attribute extraction
│   │       ├── catalog/search/route.ts
│   │       ├── catalog/batch/route.ts
│   │       ├── match/catalog/[id]/route.ts
│   │       ├── match/wardrobe/route.ts
│   │       ├── score-outfit/route.ts  # Claude-backed outfit score with heuristic fallback
│   │       ├── assistant/route.ts     # Multi-agent Claude crew entry point
│   │       └── tryon/route.ts         # Fal.ai FASHN v1.6 proxy
│   ├── components/
│   │   ├── layout/{BottomNav,IPhoneFrame}.tsx
│   │   ├── tour/{Tour,TourProvider,TourLauncher,AutoStartTour,FirstVisitRedirect}.tsx
│   │   ├── home/{WeatherCard,HomeStats,TodayCard}.tsx
│   │   ├── ui/ItemCard.tsx
│   │   └── wardrobe/{UploadDialog,OutfitsList,ClosetTabs}.tsx
│   ├── lib/
│   │   ├── claude.ts                  # Client factory + per-role model constants
│   │   ├── agents.ts                  # 3-agent crew orchestration
│   │   ├── matching.ts                # Port of V2's rule-based matching engine
│   │   ├── catalog.ts                 # CSV loader + keyword search
│   │   ├── embeddings.ts              # Transformers.js + cosine search
│   │   ├── weather.ts, store.ts, types.ts, utils.ts
│   └── data/
│       ├── vinted_catalog.csv
│       ├── catalog_embeddings.bin     # Pre-built semantic index — tracked in git so deploys just work
│       ├── catalog_embeddings.meta.json
│       ├── wardrobe.json / profile.json / outfits.json / wishlist.json  # seeds
│       └── wardrobe_images/
├── scripts/
│   ├── embed_catalog.ts               # Offline catalog embedding
│   ├── evaluate.ts                    # 20-query tool-selection evaluation harness
│   └── generate_icons.mjs             # PWA icons
├── public/                            # manifest.json, PWA icons, wardrobe seed photos
├── next.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

## Setup

### 1. Install

```bash
cd Vinted_Outfit_Matching_v3
npm install
```

### 2. Configure environment

Copy the example env file and fill in at minimum `ANTHROPIC_API_KEY`:

```bash
cp .env.example .env.local
```

| Variable | Required | Source |
|----------|----------|--------|
| `ANTHROPIC_API_KEY` | yes | https://console.anthropic.com/ |
| `FAL_KEY` | optional | https://fal.ai — enables virtual try-on |
| `NEXT_PUBLIC_IMAGE_CDN` | optional | Override image CDN prefix (default: Cloudinary copy of the Vinted dataset) |

### 3. Run the dev server

```bash
npm run dev
```

The app is mobile-first and designed to be viewed at ≤480 px wide. On desktop it renders inside an iPhone frame; on a phone it fills the viewport edge-to-edge. Use "Add to Home Screen" in Safari / Chrome to install the PWA.

### 4. (Optional) Rebuild the semantic index

The catalog embeddings file (`src/data/catalog_embeddings.bin`) is committed to the repo so deploys work out of the box. If you change `vinted_catalog.csv` or switch embedding models, rebuild with:

```bash
npm run embed-catalog
```

### 5. (Optional) Run the evaluation harness

```bash
npm run eval
```

Runs 20 predefined queries through the three-agent crew and reports tool-selection accuracy.

## Deployment

Vercel is the reference target. Add `ANTHROPIC_API_KEY` (required) and `FAL_KEY` (optional) as environment variables in the Vercel project. The 44K-row CSV and the 65 MB embedding index are both tracked in git, so no separate data store is needed.

## Attribution

- Inspired by the *Libre Closet* project (AGPL-3.0) for the wardrobe UX and client-side ONNX background removal patterns. No source was copied; patterns were re-implemented in-house.
- Catalog dataset based on the Kaggle "Fashion Product Images" set with Vinted-style seller metadata added in V1.
- Matching engine ported verbatim from V2's Python `services/matching_engine.py` — 28 colour groups, 156 category pairings, role-aware outfit bundling — plus a new profile-driven gender hard filter on top.

## License

Academic coursework submission; not licensed for redistribution.
