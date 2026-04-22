/**
 * matching.ts
 * -----------
 * Rule-based outfit matching — verbatim port of
 * Assignment 2's `services/matching_engine.py`.
 *
 * Logic summary:
 * - Gender: hard filter (Men/Women separate, Unisex matches both)
 * - Season: soft score boost
 * - Usage/Occasion: soft score boost
 * - Colour harmony: soft score boost
 * - Category compatibility: defines which article types can match together
 * - One result per outfit role (top, bottom, shoes, accessory)
 */

import { loadCatalog } from "./catalog";
import type { CatalogItem, WardrobeItem } from "./types";
import { imageUrl } from "./utils";

// ---------------------------------------------------------------------------
// GENDER COMPATIBILITY — hard filter
// ---------------------------------------------------------------------------
export const GENDER_COMPAT: Record<string, string[]> = {
  Men: ["Men", "Unisex"],
  Women: ["Women", "Unisex"],
  Unisex: ["Men", "Women", "Unisex", "Boys", "Girls"],
  Boys: ["Boys", "Unisex"],
  Girls: ["Girls", "Unisex"],
};

// ---------------------------------------------------------------------------
// COLOUR HARMONY — soft +30 if colours are compatible
// ---------------------------------------------------------------------------
export const COLOUR_COMPAT: Record<string, string[]> = {
  Black: ["White", "Grey", "Red", "Blue", "Navy Blue", "Silver", "Gold", "Beige", "Cream", "Off White", "Pink", "Yellow", "Maroon", "Green", "Multi"],
  White: ["Black", "Grey", "Blue", "Navy Blue", "Red", "Green", "Beige", "Pink", "Brown", "Gold", "Silver", "Multi", "Teal", "Olive", "Maroon"],
  Blue: ["White", "Grey", "Black", "Beige", "Brown", "Navy Blue", "Silver", "Off White", "Cream"],
  "Navy Blue": ["White", "Beige", "Grey", "Silver", "Gold", "Cream", "Off White", "Brown", "Red"],
  Grey: ["White", "Black", "Blue", "Navy Blue", "Red", "Pink", "Purple", "Teal", "Silver"],
  Brown: ["Beige", "Cream", "White", "Olive", "Khaki", "Blue", "Mustard", "Tan", "Off White", "Coffee Brown"],
  Beige: ["Brown", "White", "Black", "Navy Blue", "Olive", "Khaki", "Tan", "Cream", "Mustard", "Gold"],
  Red: ["Black", "White", "Grey", "Navy Blue", "Beige", "Gold"],
  Green: ["White", "Beige", "Brown", "Khaki", "Olive", "Navy Blue", "Black", "Mustard"],
  Olive: ["Beige", "Brown", "White", "Khaki", "Mustard", "Black"],
  Khaki: ["Brown", "Olive", "Beige", "White", "Navy Blue", "Black"],
  Pink: ["White", "Grey", "Black", "Beige", "Gold", "Silver", "Mauve", "Lavender", "Nude"],
  Purple: ["White", "Grey", "Black", "Silver", "Gold", "Lavender"],
  Maroon: ["White", "Beige", "Black", "Gold", "Grey", "Cream"],
  Yellow: ["White", "Black", "Grey", "Navy Blue", "Brown", "Mustard"],
  Mustard: ["Brown", "Olive", "Beige", "Black", "Navy Blue", "White"],
  Orange: ["White", "Black", "Brown", "Beige", "Navy Blue"],
  Teal: ["White", "Grey", "Black", "Beige", "Gold", "Brown"],
  Gold: ["Black", "White", "Navy Blue", "Brown", "Maroon", "Beige"],
  Silver: ["Black", "White", "Grey", "Navy Blue", "Blue"],
  Cream: ["Brown", "Beige", "Black", "Navy Blue", "Maroon", "Gold"],
  "Off White": ["Black", "Brown", "Navy Blue", "Beige", "Maroon"],
  Lavender: ["White", "Grey", "Purple", "Pink", "Silver"],
  Peach: ["White", "Brown", "Beige", "Gold", "Cream"],
  Rust: ["Brown", "Beige", "White", "Black", "Olive"],
  Burgundy: ["White", "Beige", "Black", "Grey", "Gold"],
  Charcoal: ["White", "Black", "Grey", "Red", "Blue"],
  "Turquoise Blue": ["White", "Black", "Brown", "Beige"],
  Nude: ["White", "Beige", "Brown", "Black", "Gold"],
  Multi: ["Black", "White", "Beige", "Grey", "Navy Blue"],
};

// ---------------------------------------------------------------------------
// USAGE / OCCASION COMPATIBILITY — soft +25
// ---------------------------------------------------------------------------
export const USAGE_COMPAT: Record<string, string[]> = {
  Casual: ["Casual", "Smart Casual", "Travel", "Home"],
  Formal: ["Formal", "Smart Casual"],
  "Smart Casual": ["Smart Casual", "Casual", "Formal"],
  Sports: ["Sports", "Casual"],
  Ethnic: ["Ethnic", "Party"],
  Party: ["Party", "Casual", "Ethnic"],
  Travel: ["Travel", "Casual", "Sports"],
  Home: ["Home", "Casual"],
};

// ---------------------------------------------------------------------------
// SEASON COMPATIBILITY — soft +15
// ---------------------------------------------------------------------------
export const SEASON_COMPAT: Record<string, string[]> = {
  Summer: ["Summer", "Spring", "Fall"],
  Winter: ["Winter", "Fall"],
  Spring: ["Spring", "Summer", "Fall"],
  Fall: ["Fall", "Summer", "Winter", "Spring"], // wildcard
};

// ---------------------------------------------------------------------------
// OUTFIT ROLES
// ---------------------------------------------------------------------------
export const ARTICLE_ROLES: Record<string, string> = {
  // Tops
  Tshirts: "top", Shirts: "top", Tops: "top", Blouses: "top",
  Sweaters: "top", Sweatshirts: "top", Jackets: "top",
  Blazers: "top", Kurtas: "top", Kurtis: "top", Tunics: "top",
  Shrug: "top", Waistcoat: "top", "Nehru Jackets": "top",
  Suits: "top", "Rain Jacket": "top", "Lounge Tshirts": "top",
  Camisoles: "top",
  // Bottoms
  Jeans: "bottom", Trousers: "bottom", Shorts: "bottom",
  "Track Pants": "bottom", Skirts: "bottom", Capris: "bottom",
  Leggings: "bottom", Jeggings: "bottom", Salwar: "bottom",
  Churidar: "bottom", Patiala: "bottom", "Lounge Pants": "bottom",
  "Lounge Shorts": "bottom", "Rain Trousers": "bottom",
  // Full outfits
  Dresses: "top", Rompers: "top", Jumpsuit: "top",
  Sarees: "top", "Lehenga Choli": "top", "Kurta Sets": "top",
  "Clothing Set": "top", Tracksuits: "top",
  // Shoes
  "Casual Shoes": "shoes", "Formal Shoes": "shoes", "Sports Shoes": "shoes",
  Heels: "shoes", Flats: "shoes", Sandals: "shoes",
  "Flip Flops": "shoes", Boots: "shoes", "Sports Sandals": "shoes",
  Booties: "shoes",
  // Watches
  Watches: "watch",
  // Bags
  Handbags: "bag", Backpacks: "bag", Clutches: "bag",
  Wallets: "bag", "Laptop Bag": "bag", "Duffel Bag": "bag",
  Rucksacks: "bag", "Messenger Bag": "bag", "Waist Pouch": "bag",
  // Jewellery / small accessories
  Sunglasses: "accessory", Belts: "accessory", Socks: "accessory",
  Ties: "accessory", Cufflinks: "accessory", Scarves: "accessory",
  Stoles: "accessory", Mufflers: "accessory", Caps: "accessory",
  Hat: "accessory", Earrings: "accessory", "Necklace and Chains": "accessory",
  Bracelet: "accessory", Bangle: "accessory", Ring: "accessory",
  Pendant: "accessory", "Jewellery Set": "accessory", Wristbands: "accessory",
  Headband: "accessory", Dupatta: "accessory", Gloves: "accessory",
  Suspenders: "accessory", "Ties and Cufflinks": "accessory",
};

export const OUTFIT_ROLE_ORDER = ["top", "bottom", "shoes", "accessory"] as const;
export const ACCESSORY_ROLES = new Set(["watch", "bag", "accessory"]);

// ---------------------------------------------------------------------------
// CATEGORY COMPATIBILITY — seed article type → compatible article types
// ---------------------------------------------------------------------------
export const CATEGORY_COMPAT: Record<string, string[]> = {
  // Tops
  Tshirts: ["Jeans", "Shorts", "Track Pants", "Casual Shoes", "Sports Shoes", "Flip Flops", "Watches", "Caps", "Sunglasses", "Belts", "Backpacks", "Socks"],
  Shirts: ["Jeans", "Trousers", "Chinos", "Shorts", "Formal Shoes", "Casual Shoes", "Watches", "Belts", "Sunglasses", "Ties", "Cufflinks", "Wallets"],
  Tops: ["Jeans", "Skirts", "Shorts", "Leggings", "Heels", "Flats", "Casual Shoes", "Handbags", "Sunglasses", "Earrings", "Necklace and Chains", "Watches"],
  Blazers: ["Trousers", "Jeans", "Formal Shoes", "Casual Shoes", "Shirts", "Ties", "Watches", "Belts", "Cufflinks"],
  Suits: ["Formal Shoes", "Ties", "Cufflinks", "Watches", "Belts", "Wallets"],
  Sweaters: ["Jeans", "Trousers", "Casual Shoes", "Boots", "Scarves", "Caps", "Watches"],
  Sweatshirts: ["Track Pants", "Jeans", "Sports Shoes", "Casual Shoes", "Caps", "Backpacks", "Socks"],
  Jackets: ["Jeans", "Trousers", "Casual Shoes", "Sports Shoes", "Backpacks", "Caps", "Watches"],
  Kurtas: ["Salwar", "Churidar", "Patiala", "Flats", "Sandals", "Heels", "Earrings", "Necklace and Chains", "Dupatta", "Handbags", "Watches"],
  Kurtis: ["Salwar", "Churidar", "Leggings", "Flats", "Sandals", "Earrings", "Dupatta", "Handbags"],
  Tunics: ["Leggings", "Jeans", "Flats", "Sandals", "Handbags", "Earrings"],
  Waistcoat: ["Shirts", "Trousers", "Formal Shoes", "Watches", "Ties"],
  "Nehru Jackets": ["Kurtas", "Churidar", "Formal Shoes", "Watches"],
  Shrug: ["Tops", "Dresses", "Jeans", "Heels", "Handbags"],
  Camisoles: ["Jeans", "Shorts", "Skirts", "Casual Shoes", "Flats"],
  // Bottoms
  Jeans: ["Tshirts", "Shirts", "Tops", "Casual Shoes", "Sports Shoes", "Heels", "Flats", "Belts", "Watches", "Sunglasses", "Handbags", "Backpacks"],
  Trousers: ["Shirts", "Blazers", "Formal Shoes", "Casual Shoes", "Belts", "Watches", "Ties"],
  Shorts: ["Tshirts", "Tops", "Casual Shoes", "Sports Shoes", "Flip Flops", "Sunglasses", "Caps"],
  Skirts: ["Tops", "Blouses", "Heels", "Flats", "Handbags", "Earrings", "Necklace and Chains"],
  "Track Pants": ["Tshirts", "Sweatshirts", "Sports Shoes", "Socks", "Caps", "Backpacks"],
  Leggings: ["Tops", "Kurtis", "Tunics", "Flats", "Casual Shoes", "Handbags"],
  Jeggings: ["Tops", "Tshirts", "Casual Shoes", "Flats", "Handbags"],
  Capris: ["Tops", "Tshirts", "Casual Shoes", "Flats", "Sandals"],
  Salwar: ["Kurtas", "Kurtis", "Flats", "Sandals", "Earrings"],
  Churidar: ["Kurtas", "Kurtis", "Flats", "Sandals", "Earrings"],
  // Full outfits
  Dresses: ["Heels", "Flats", "Sandals", "Handbags", "Clutches", "Earrings", "Necklace and Chains", "Sunglasses", "Watches", "Scarves"],
  Sarees: ["Heels", "Flats", "Earrings", "Necklace and Chains", "Bangle", "Handbags", "Clutches"],
  "Lehenga Choli": ["Heels", "Flats", "Earrings", "Necklace and Chains", "Bangle", "Clutches"],
  Jumpsuit: ["Heels", "Flats", "Casual Shoes", "Handbags", "Clutches", "Earrings", "Sunglasses"],
  Rompers: ["Sandals", "Flats", "Casual Shoes", "Sunglasses", "Handbags"],
  Tracksuits: ["Sports Shoes", "Socks", "Caps", "Backpacks", "Wristbands"],
  // Shoes
  "Casual Shoes": ["Jeans", "Shorts", "Tshirts", "Shirts", "Tops", "Watches", "Sunglasses", "Belts", "Backpacks"],
  "Formal Shoes": ["Trousers", "Suits", "Shirts", "Blazers", "Ties", "Watches", "Belts", "Wallets"],
  "Sports Shoes": ["Track Pants", "Shorts", "Tshirts", "Sweatshirts", "Socks", "Caps", "Backpacks", "Wristbands"],
  Heels: ["Dresses", "Skirts", "Jeans", "Trousers", "Tops", "Handbags", "Clutches", "Earrings"],
  Flats: ["Jeans", "Skirts", "Dresses", "Leggings", "Kurtas", "Handbags", "Earrings"],
  Sandals: ["Dresses", "Shorts", "Skirts", "Kurtas", "Tops", "Handbags", "Sunglasses"],
  "Flip Flops": ["Shorts", "Tshirts", "Casual Shoes", "Sunglasses"],
  "Sports Sandals": ["Track Pants", "Shorts", "Tshirts", "Socks"],
  // Accessories / Watches / Bags
  Watches: ["Shirts", "Tshirts", "Jeans", "Trousers", "Formal Shoes", "Casual Shoes", "Belts", "Wallets"],
  Sunglasses: ["Tshirts", "Shirts", "Tops", "Dresses", "Casual Shoes", "Caps", "Handbags", "Backpacks"],
  Belts: ["Jeans", "Trousers", "Shirts", "Formal Shoes", "Casual Shoes", "Watches"],
  Handbags: ["Dresses", "Tops", "Jeans", "Skirts", "Heels", "Flats", "Sunglasses", "Earrings"],
  Backpacks: ["Tshirts", "Sweatshirts", "Jeans", "Track Pants", "Casual Shoes", "Sports Shoes", "Caps"],
  Clutches: ["Dresses", "Sarees", "Heels", "Earrings", "Necklace and Chains"],
  Ties: ["Shirts", "Suits", "Blazers", "Formal Shoes", "Cufflinks", "Watches"],
  Cufflinks: ["Shirts", "Suits", "Blazers", "Ties", "Watches"],
  Scarves: ["Sweaters", "Jackets", "Coats", "Casual Shoes"],
  Caps: ["Tshirts", "Sweatshirts", "Jackets", "Sports Shoes", "Casual Shoes", "Backpacks", "Sunglasses"],
  Socks: ["Sports Shoes", "Casual Shoes", "Track Pants", "Shorts"],
  Earrings: ["Dresses", "Tops", "Kurtas", "Sarees", "Handbags"],
  "Necklace and Chains": ["Dresses", "Tops", "Tshirts", "Handbags"],
  Wallets: ["Watches", "Belts", "Formal Shoes", "Shirts"],
  Dupatta: ["Kurtas", "Kurtis", "Salwar", "Churidar", "Sandals"],
  Bangle: ["Sarees", "Kurtas", "Lehenga Choli", "Earrings"],
};

// ---------------------------------------------------------------------------
// Wardrobe → Catalog article type mapping
// ---------------------------------------------------------------------------
const WARDROBE_TYPE_MAP: Record<string, string> = {
  "T-Shirt": "Tshirts", Shirt: "Shirts", Blouse: "Blouses",
  Sweater: "Sweaters", Hoodie: "Sweatshirts", Jacket: "Jackets",
  Blazer: "Blazers", Coat: "Jackets", Dress: "Dresses",
  Skirt: "Skirts", Jeans: "Jeans", Trousers: "Trousers",
  Shorts: "Shorts", Sneakers: "Casual Shoes", Boots: "Boots",
  Sandals: "Sandals", Heels: "Heels", Flats: "Flats",
  Bag: "Handbags", Watch: "Watches", Sunglasses: "Sunglasses",
  Scarf: "Scarves", Hat: "Caps", Belt: "Belts",
};

// Category-level mapping (V3 wardrobe items use broader categories)
const WARDROBE_CATEGORY_TO_ARTICLE: Record<string, string> = {
  top: "Tshirts",
  bottom: "Jeans",
  dress: "Dresses",
  outerwear: "Jackets",
  shoes: "Casual Shoes",
  accessory: "Watches",
  bag: "Handbags",
  other: "Tshirts",
};

// ---------------------------------------------------------------------------
// Domain types
// ---------------------------------------------------------------------------
export interface MatchResult {
  id: string;
  name: string;
  type: string;
  articleType: string;
  subCategory?: string;
  color?: string;
  colour?: string;
  seller?: string;
  price?: number;
  condition?: string;
  score: number;
  explanation: string;
  image_path: string;
  _source: "catalog" | "wardrobe";
  image_filename?: string;
}

export interface BundleItem {
  id: string;
  name: string;
  articleType: string;
  role: string;
  colour?: string;
  color?: string;
  seller?: string;
  price?: number;
  condition?: string;
  image_path?: string;
  image_filename?: string;
  is_seed: boolean;
  _source: "catalog" | "wardrobe";
}

// Internal "seed" shape used for scoring — mirrors the Python pandas Series.
interface Seed {
  id: string;
  productDisplayName: string;
  articleType: string;
  baseColour: string;
  gender: string;
  usage: string;
  season: string;
  seller: string;
  price: number;
  condition: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function catalogToSeed(item: CatalogItem): Seed {
  return {
    id: item.id,
    productDisplayName: item.title,
    articleType: item.articleType ?? "",
    baseColour: item.color ?? "Multi",
    gender: item.gender ?? "Unisex",
    usage: item.usage ?? "Casual",
    season: item.season ?? "Fall",
    seller: item.seller ?? item.brand ?? "",
    price: item.price ?? 0,
    condition: item.condition ?? "Good",
  };
}

function wardrobeToSeed(w: WardrobeItem): Seed {
  const typeStr = String(w.category ?? "other");
  // Prefer the explicit V2-style type if it was kept on the record (older
  // wardrobe entries have richer labels); otherwise derive from category.
  const derived =
    WARDROBE_TYPE_MAP[typeStr] ?? WARDROBE_CATEGORY_TO_ARTICLE[typeStr] ?? typeStr;
  return {
    id: w.id,
    productDisplayName: w.name ?? "",
    articleType: derived,
    baseColour: w.color ?? "Multi",
    gender: w.gender ?? "Unisex",
    usage: titleCase(String(w.occasion ?? "Casual")),
    season: titleCase(String(w.season ?? "Fall")),
    seller: "__wardrobe__",
    price: 0,
    condition: "Owned",
  };
}

function titleCase(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function scoreCandidate(seed: Seed, cand: CatalogItem): number {
  let score = 0;

  const compColours = COLOUR_COMPAT[seed.baseColour] ?? [];
  if (cand.color && compColours.includes(cand.color)) score += 30;

  const compUsages = USAGE_COMPAT[seed.usage] ?? [seed.usage];
  if (cand.usage && compUsages.includes(cand.usage)) score += 25;

  const compSeasons = SEASON_COMPAT[seed.season] ?? [seed.season];
  if (cand.season && compSeasons.includes(cand.season)) score += 15;

  if (seed.seller && cand.seller && seed.seller === cand.seller) score += 40;

  score += randInt(1, 15);
  return score;
}

function genderFilter(seedGender: string, items: CatalogItem[], profileGender?: string): CatalogItem[] {
  const seedAllowed = GENDER_COMPAT[seedGender] ?? [seedGender];
  const profileAllowed =
    profileGender && profileGender !== "Unisex" && profileGender !== "Non-binary" && profileGender !== "Prefer not to say"
      ? GENDER_COMPAT[profileGender] ?? [profileGender]
      : null;
  // Intersect: candidate must be compatible with the seed AND (if a profile
  // gender is set) the user's own gender. This prevents cross-gender mixing.
  return items.filter((x) => {
    if (!x.gender) return true;
    if (!seedAllowed.includes(x.gender)) return false;
    if (profileAllowed && !profileAllowed.includes(x.gender)) return false;
    return true;
  });
}

function buildExplanation(seed: Seed, cand: CatalogItem): string {
  const reasons: string[] = [];
  if (cand.color && (COLOUR_COMPAT[seed.baseColour] ?? []).includes(cand.color)) {
    reasons.push(`Colour harmony (${seed.baseColour} + ${cand.color})`);
  }
  if (cand.usage && (USAGE_COMPAT[seed.usage] ?? []).includes(cand.usage)) {
    reasons.push(`${cand.usage} vibe`);
  }
  if (seed.seller && cand.seller && seed.seller === cand.seller) {
    reasons.push("Same seller — save on shipping!");
  }
  if (reasons.length === 0) reasons.push("Complementary style");
  return reasons.join(" · ");
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Fetch a single catalog item by id. */
export function getItem(itemId: string): CatalogItem | undefined {
  return loadCatalog().find((x) => x.id === itemId);
}

/**
 * Find up-to `numMatches` complementary catalog items for a catalog seed.
 * Applies gender hard-filter + CATEGORY_COMPAT hard-filter + soft scoring.
 */
export function getMatches(itemId: string, numMatches = 6, profileGender?: string): MatchResult[] {
  const seedItem = getItem(itemId);
  if (!seedItem) return [];
  const seed = catalogToSeed(seedItem);
  const compatibleTypes = CATEGORY_COMPAT[seed.articleType] ?? [];
  if (compatibleTypes.length === 0) return [];

  const all = loadCatalog();
  const pool = genderFilter(seed.gender, all, profileGender).filter(
    (x) => x.articleType && compatibleTypes.includes(x.articleType) && x.id !== itemId
  );
  if (pool.length === 0) return [];

  const scored = pool.map((x) => ({ item: x, score: scoreCandidate(seed, x) }));
  scored.sort((a, b) => b.score - a.score);

  return diversifyMatches(seed, scored, numMatches);
}

/**
 * Build a complete outfit (top / bottom / shoes / accessory) around
 * a catalog seed item. Guarantees one item per outfit role.
 */
export function getOutfitBundle(itemId: string, numItems = 4, profileGender?: string): BundleItem[] {
  const seedItem = getItem(itemId);
  if (!seedItem) return [];
  const seed = catalogToSeed(seedItem);
  const seedRole = ARTICLE_ROLES[seed.articleType] ?? "other";

  const bundle: BundleItem[] = [
    {
      id: seed.id,
      name: seed.productDisplayName,
      articleType: seed.articleType,
      role: seedRole,
      colour: seed.baseColour,
      color: seed.baseColour,
      seller: seed.seller,
      price: seed.price,
      condition: seed.condition,
      image_path: imageUrl(seed.id),
      is_seed: true,
      _source: "catalog",
    },
  ];
  const filled = new Set<string>([seedRole]);

  return fillBundle(seed, bundle, filled, numItems, false, profileGender);
}

/**
 * Find catalog matches for a wardrobe seed item (e.g. user's own navy hoodie
 * → complementary jeans/sneakers from the Vinted catalog).
 */
export function getCatalogMatchesForWardrobe(
  wardrobeItem: WardrobeItem,
  numMatches = 6,
  profileGender?: string
): MatchResult[] {
  const seed = wardrobeToSeed(wardrobeItem);
  const compatibleTypes = CATEGORY_COMPAT[seed.articleType] ?? [];
  if (compatibleTypes.length === 0) return [];

  const all = loadCatalog();
  const pool = genderFilter(seed.gender, all, profileGender).filter(
    (x) => x.articleType && compatibleTypes.includes(x.articleType)
  );
  if (pool.length === 0) return [];

  const scored = pool.map((x) => ({ item: x, score: scoreCandidate(seed, x) }));
  scored.sort((a, b) => b.score - a.score);
  return diversifyMatches(seed, scored, numMatches);
}

/**
 * Find other wardrobe items that pair with a given wardrobe seed item.
 */
export function getWardrobeMatchesForWardrobe(
  wardrobeItem: WardrobeItem,
  allWardrobe: WardrobeItem[],
  numMatches = 6
): MatchResult[] {
  const seed = wardrobeToSeed(wardrobeItem);
  const reverse: Record<string, string> = Object.fromEntries(
    Object.entries(WARDROBE_TYPE_MAP).map(([k, v]) => [v, k])
  );

  const compatibleCatalog = CATEGORY_COMPAT[seed.articleType] ?? [];
  const compatibleWardrobeTypes = new Set<string>();
  for (const ct of compatibleCatalog) {
    if (reverse[ct]) compatibleWardrobeTypes.add(reverse[ct]);
    compatibleWardrobeTypes.add(ct);
  }
  // Also map through category → article type to be tolerant of V3 schema
  const roleOfSeed = ARTICLE_ROLES[seed.articleType] ?? "other";
  const compatibleCategories = new Set<string>();
  for (const [art, role] of Object.entries(ARTICLE_ROLES)) {
    if (compatibleCatalog.includes(art)) compatibleCategories.add(role);
  }

  const results: MatchResult[] = [];
  for (const item of allWardrobe) {
    if (item.id === wardrobeItem.id) continue;
    const cat = String(item.category ?? "");
    const label = item.name ?? "";
    const isTypeMatch =
      compatibleWardrobeTypes.has(cat) ||
      compatibleCategories.has(cat) ||
      compatibleWardrobeTypes.has(label);
    if (!isTypeMatch) continue;

    let score = 0;
    if (item.color && (COLOUR_COMPAT[seed.baseColour] ?? []).includes(item.color)) {
      score += 30;
    }
    const itemOcc = titleCase(String(item.occasion ?? "Casual"));
    if ((USAGE_COMPAT[seed.usage] ?? []).includes(itemOcc)) score += 25;
    const itemSeason = titleCase(String(item.season ?? "Fall"));
    if ((SEASON_COMPAT[seed.season] ?? []).includes(itemSeason)) score += 15;
    score += randInt(1, 15);

    const article = WARDROBE_TYPE_MAP[cat] ?? WARDROBE_CATEGORY_TO_ARTICLE[cat] ?? cat;
    results.push({
      id: item.id,
      name: item.name ?? item.category,
      type: article,
      articleType: article,
      color: item.color,
      colour: item.color,
      score,
      explanation: `Matches your ${seed.baseColour} ${wardrobeItem.name ?? wardrobeItem.category}`,
      image_path: item.imagePath,
      image_filename: item.imagePath,
      _source: "wardrobe",
    });
  }
  results.sort((a, b) => b.score - a.score);
  return diversifyResults(results, numMatches, (r) => ARTICLE_ROLES[r.articleType] ?? "other");
}

/**
 * Build a complete outfit around a wardrobe seed using catalog items for the
 * remaining roles.
 */
export function getCatalogBundleForWardrobe(
  wardrobeItem: WardrobeItem,
  numItems = 4,
  profileGender?: string
): BundleItem[] {
  const seed = wardrobeToSeed(wardrobeItem);
  const seedRole = ARTICLE_ROLES[seed.articleType] ?? "other";
  const bundle: BundleItem[] = [
    {
      id: wardrobeItem.id,
      name: wardrobeItem.name ?? wardrobeItem.category,
      articleType: wardrobeItem.category ?? seed.articleType,
      role: seedRole,
      colour: wardrobeItem.color,
      color: wardrobeItem.color,
      price: 0,
      condition: "Owned",
      image_filename: wardrobeItem.imagePath,
      image_path: wardrobeItem.imagePath,
      is_seed: true,
      _source: "wardrobe",
    },
  ];
  const filled = new Set<string>([seedRole]);
  return fillBundle(seed, bundle, filled, numItems, true, profileGender);
}

/**
 * Build a complete outfit around a wardrobe seed using ONLY the user's own
 * wardrobe for the remaining roles.
 */
export function getWardrobeBundleForWardrobe(
  wardrobeItem: WardrobeItem,
  allWardrobe: WardrobeItem[],
  numItems = 4
): BundleItem[] {
  const seedRole = ARTICLE_ROLES[wardrobeToSeed(wardrobeItem).articleType] ?? (wardrobeItem.category ?? "other");
  const bundle: BundleItem[] = [
    {
      id: wardrobeItem.id,
      name: wardrobeItem.name ?? wardrobeItem.category,
      articleType: wardrobeItem.category ?? "",
      role: seedRole,
      colour: wardrobeItem.color,
      color: wardrobeItem.color,
      price: 0,
      condition: "Owned",
      image_filename: wardrobeItem.imagePath,
      image_path: wardrobeItem.imagePath,
      is_seed: true,
      _source: "wardrobe",
    },
  ];
  const filled = new Set<string>([seedRole]);
  const rolesNeeded = OUTFIT_ROLE_ORDER.filter((r) => !filled.has(r)).slice(0, numItems - 1);

  const pool = allWardrobe.filter((x) => x.id !== wardrobeItem.id);
  // Group wardrobe items by role
  const byRole = new Map<string, WardrobeItem[]>();
  for (const w of pool) {
    const cat = String(w.category ?? "other");
    const role = cat === "top" || cat === "bottom" || cat === "shoes" || cat === "outerwear" || cat === "dress"
      ? (cat === "outerwear" || cat === "dress" ? "top" : cat)
      : "accessory";
    if (!byRole.has(role)) byRole.set(role, []);
    byRole.get(role)!.push(w);
  }

  const seed = wardrobeToSeed(wardrobeItem);
  for (const role of rolesNeeded) {
    const candidates = byRole.get(role) ?? [];
    if (candidates.length === 0) continue;
    // Score wardrobe candidates
    const ranked = candidates
      .map((c) => {
        let s = 0;
        if (c.color && (COLOUR_COMPAT[seed.baseColour] ?? []).includes(c.color)) s += 30;
        const occ = titleCase(String(c.occasion ?? "Casual"));
        if ((USAGE_COMPAT[seed.usage] ?? []).includes(occ)) s += 25;
        const season = titleCase(String(c.season ?? "Fall"));
        if ((SEASON_COMPAT[seed.season] ?? []).includes(season)) s += 15;
        s += randInt(1, 15);
        return { item: c, score: s };
      })
      .sort((a, b) => b.score - a.score);
    const best = ranked[0].item;
    bundle.push({
      id: best.id,
      name: best.name ?? best.category,
      articleType: best.category ?? "",
      role,
      colour: best.color,
      color: best.color,
      price: 0,
      condition: "Owned",
      image_filename: best.imagePath,
      image_path: best.imagePath,
      is_seed: false,
      _source: "wardrobe",
    });
  }

  return bundle;
}

export function totalPrice(bundle: BundleItem[]): number {
  return bundle.reduce((acc, x) => acc + (x.price ?? 0), 0);
}

export function sameSellerItems(bundle: BundleItem[]): BundleItem[] {
  if (bundle.length === 0) return [];
  const seedSeller = bundle[0].seller;
  if (!seedSeller) return [];
  return bundle.filter((x) => x.seller === seedSeller);
}

// ---------------------------------------------------------------------------
// Diversity helpers
// ---------------------------------------------------------------------------
function diversifyMatches(
  seed: Seed,
  scored: { item: CatalogItem; score: number }[],
  num: number
): MatchResult[] {
  const top = scored.slice(0, num * 3);
  const maxAccessories = Math.max(1, Math.floor(num / 3));
  const seenTypes = new Map<string, number>();
  let accessoryCount = 0;
  const out: MatchResult[] = [];
  for (const { item, score } of top) {
    const atype = item.articleType ?? "";
    const role = ARTICLE_ROLES[atype] ?? "other";
    if (ACCESSORY_ROLES.has(role)) {
      if (accessoryCount >= maxAccessories) continue;
      accessoryCount += 1;
    }
    const count = (seenTypes.get(atype) ?? 0) + 1;
    if (count > 2) continue;
    seenTypes.set(atype, count);
    out.push({
      id: item.id,
      name: item.title,
      type: atype,
      articleType: atype,
      subCategory: item.subcategory,
      color: item.color,
      colour: item.color,
      seller: item.seller,
      price: item.price,
      condition: item.condition,
      score,
      explanation: buildExplanation(seed, item),
      image_path: imageUrl(item.id),
      _source: "catalog",
    });
    if (out.length >= num) break;
  }
  return out;
}

function diversifyResults(
  results: MatchResult[],
  num: number,
  roleOf: (r: MatchResult) => string
): MatchResult[] {
  const maxAccessories = Math.max(1, Math.floor(num / 3));
  let accessoryCount = 0;
  const out: MatchResult[] = [];
  for (const r of results) {
    const role = roleOf(r);
    if (ACCESSORY_ROLES.has(role)) {
      if (accessoryCount >= maxAccessories) continue;
      accessoryCount += 1;
    }
    out.push(r);
    if (out.length >= num) break;
  }
  return out;
}

function fillBundle(
  seed: Seed,
  bundle: BundleItem[],
  filled: Set<string>,
  numItems: number,
  _fromWardrobeSeed: boolean,
  profileGender?: string
): BundleItem[] {
  const all = loadCatalog();
  const pool = genderFilter(seed.gender, all, profileGender).filter((x) => x.id !== seed.id);
  // Pre-score the whole pool — matches V2's eager-score pattern
  const scored = pool.map((x) => ({ item: x, score: scoreCandidate(seed, x) }));
  scored.sort((a, b) => b.score - a.score);
  let remaining = scored;

  const rolesNeeded = OUTFIT_ROLE_ORDER.filter((r) => !filled.has(r)).slice(0, numItems - 1);

  for (const role of rolesNeeded) {
    let roleTypes = Object.entries(ARTICLE_ROLES)
      .filter(([, r]) => r === role)
      .map(([art]) => art);
    const compatible = CATEGORY_COMPAT[seed.articleType] ?? [];
    if (compatible.length > 0) {
      const filtered = roleTypes.filter((t) => compatible.includes(t));
      if (filtered.length > 0) roleTypes = filtered;
    }
    const candidates = remaining.filter(
      ({ item }) => item.articleType && roleTypes.includes(item.articleType)
    );
    if (candidates.length === 0) continue;
    const best = candidates[0].item;
    bundle.push({
      id: best.id,
      name: best.title,
      articleType: best.articleType ?? "",
      role,
      colour: best.color,
      color: best.color,
      seller: best.seller,
      price: best.price,
      condition: best.condition,
      image_path: imageUrl(best.id),
      is_seed: false,
      _source: "catalog",
    });
    remaining = remaining.filter(({ item }) => item.id !== best.id);
    filled.add(role);
  }

  return bundle;
}
