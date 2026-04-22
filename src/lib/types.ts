export type GarmentCategory =
  | "top"
  | "bottom"
  | "outerwear"
  | "dress"
  | "shoes"
  | "accessory"
  | "underwear"
  | "bag"
  | "other";

export type Season = "spring" | "summer" | "autumn" | "winter" | "all";
export type Occasion = "casual" | "work" | "formal" | "sport" | "evening" | "any";

export interface WardrobeItem {
  id: string;
  name?: string;
  category: GarmentCategory | string;
  color?: string;
  pattern?: string;
  material?: string;
  season?: Season;
  occasion?: Occasion;
  formality?: string;
  gender?: string;
  imagePath: string;
  notes?: string;
  createdAt: string;
}

export interface CatalogItem {
  id: string;
  title: string;
  brand?: string;
  price?: number;
  category?: string;
  subcategory?: string;
  articleType?: string;
  color?: string;
  size?: string;
  condition?: string;
  description?: string;
  image?: string;
  gender?: string;
  usage?: string;
  season?: string;
  seller?: string;
}

export interface Outfit {
  id: string;
  name: string;
  items: {
    source: "wardrobe" | "catalog";
    id: string;
    category: string;
  }[];
  notes?: string;
  score?: OutfitScore;
  createdAt: string;
  scheduledFor?: string;
  feedback?: "up" | "down";
}

export interface OutfitScore {
  total: number;
  color: number;
  weather: number;
  occasion: number;
  coherence: number;
  rationale: string;
}

export interface Profile {
  name: string;
  city: string;
  gender?: "Men" | "Women" | "Unisex" | "Non-binary" | "Prefer not to say";
  sizes: Record<string, string>;
  stylePreferences: string[];
  favoriteColors: string[];
  avatarPath?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  toolCalls?: Array<{ name: string; args: unknown; result?: unknown }>;
  timestamp: string;
}
