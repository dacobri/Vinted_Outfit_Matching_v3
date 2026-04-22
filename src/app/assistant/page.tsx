"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Send, Bot, User, Info, Save, RefreshCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  useCart,
  useOutfits,
  useProfile,
  useWardrobe,
  useWishlist,
} from "@/lib/store";
import { imageUrl, formatPrice, truncate } from "@/lib/utils";
import type { ChatMessage, CatalogItem, WardrobeItem, Outfit } from "@/lib/types";

interface AgentTrace {
  agent: string;
  model?: string;
  toolCalls?: Array<{ name: string; args: unknown; result?: unknown }>;
  output: string;
}

interface PersistedChat {
  messages: ChatMessage[];
  trace: AgentTrace[];
  resolvedByMsg: Record<string, ResolvedItem[]>;
  savedMsgs: string[];
  catalogCache: Record<string, CatalogItem>;
}

const STORAGE_KEY = "voma3:chat";

const SUGGESTIONS = [
  "What should I wear to work today?",
  "Build me a casual weekend outfit",
  "What outfit could I buy for a party?",
  "What's missing from my wardrobe?",
  "Smart casual for a 20°C dinner in Barcelona",
  "Capsule for a Lisbon weekend trip",
];

const TOKEN_REGEX = /(WARDROBE_ITEM:[\w-]+|CATALOG_ITEM:[\w-]+)/g;

type ResolvedItem =
  | { source: "wardrobe"; id: string; item: WardrobeItem }
  | { source: "catalog"; id: string; item: CatalogItem };

interface ParsedReply {
  prose: string;
  wardrobeIds: string[];
  catalogIds: string[];
}

function parseReply(reply: string): ParsedReply {
  const wardrobeIds: string[] = [];
  const catalogIds: string[] = [];
  const prose = reply.replace(TOKEN_REGEX, (tok) => {
    const [kind, id] = tok.split(":");
    if (kind === "WARDROBE_ITEM") wardrobeIds.push(id);
    if (kind === "CATALOG_ITEM") catalogIds.push(id);
    return "";
  });
  const cleaned = prose
    .split("\n")
    .map((line) => line.replace(/[\s·—\-–]+$/u, "").trimEnd())
    .join("\n")
    .replace(/\s{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n");
  return {
    prose: cleaned,
    wardrobeIds: Array.from(new Set(wardrobeIds)),
    catalogIds: Array.from(new Set(catalogIds)),
  };
}

function loadChat(): PersistedChat | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PersistedChat) : null;
  } catch {
    return null;
  }
}

function saveChat(state: PersistedChat) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* quota */
  }
}

export default function AssistantPage() {
  return (
    <Suspense fallback={null}>
      <AssistantInner />
    </Suspense>
  );
}

function AssistantInner() {
  const { items: wardrobe } = useWardrobe();
  const { profile } = useProfile();
  const { outfits, add: addOutfit } = useOutfits();
  const cart = useCart();
  const wl = useWishlist();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [trace, setTrace] = useState<AgentTrace[]>([]);
  const [showTrace, setShowTrace] = useState(false);
  const [resolvedByMsg, setResolvedByMsg] = useState<Record<string, ResolvedItem[]>>({});
  const [catalogCache, setCatalogCache] = useState<Record<string, CatalogItem>>({});
  const [savedMsgs, setSavedMsgs] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const handledSeedRef = useRef<string | null>(null);

  // Hydrate from localStorage on first mount
  useEffect(() => {
    const saved = loadChat();
    if (saved) {
      setMessages(saved.messages ?? []);
      setTrace(saved.trace ?? []);
      setResolvedByMsg(saved.resolvedByMsg ?? {});
      setCatalogCache(saved.catalogCache ?? {});
      setSavedMsgs(new Set(saved.savedMsgs ?? []));
    }
    setHydrated(true);
  }, []);

  // Persist on every change, once hydrated (to avoid overwriting with empty state before hydration).
  useEffect(() => {
    if (!hydrated) return;
    saveChat({
      messages,
      trace,
      resolvedByMsg,
      savedMsgs: Array.from(savedMsgs),
      catalogCache,
    });
  }, [hydrated, messages, trace, resolvedByMsg, savedMsgs, catalogCache]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const fetchCatalog = useCallback(
    async (ids: string[]): Promise<CatalogItem[]> => {
      const missing = ids.filter((id) => !catalogCache[id]);
      if (missing.length === 0) return ids.map((id) => catalogCache[id]).filter(Boolean);
      try {
        const res = await fetch(`/api/catalog/batch?ids=${missing.join(",")}`);
        const json = (await res.json()) as { items: CatalogItem[] };
        const next = { ...catalogCache };
        for (const it of json.items ?? []) next[it.id] = it;
        setCatalogCache(next);
        return ids.map((id) => next[id]).filter(Boolean);
      } catch {
        return [];
      }
    },
    [catalogCache]
  );

  const resolveTokens = useCallback(
    async (msgId: string, parsed: ParsedReply) => {
      const wardrobeResolved: ResolvedItem[] = parsed.wardrobeIds
        .map((id) => wardrobe.find((w) => w.id === id))
        .filter((w): w is WardrobeItem => Boolean(w))
        .map((w) => ({ source: "wardrobe" as const, id: w.id, item: w }));
      const catalogItems = await fetchCatalog(parsed.catalogIds);
      const catalogResolved: ResolvedItem[] = catalogItems.map((c) => ({
        source: "catalog" as const,
        id: c.id,
        item: c,
      }));
      setResolvedByMsg((prev) => ({ ...prev, [msgId]: [...wardrobeResolved, ...catalogResolved] }));
    },
    [wardrobe, fetchCatalog]
  );

  const send = useCallback(
    async (text: string, seedCtx?: string) => {
      if (!text.trim() || loading) return;
      const fullText = seedCtx ? `${text}\n\nContext: ${seedCtx}` : text;
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setLoading(true);
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: fullText,
            wardrobe,
            profile,
            savedOutfits: outfits,
          }),
        });
        const json = (await res.json()) as { reply: string; trace: AgentTrace[] };
        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: json.reply,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
        setTrace(json.trace ?? []);
        void resolveTokens(assistantMsg.id, parseReply(json.reply));
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: "Sorry — something went wrong. Please try again.",
            timestamp: new Date().toISOString(),
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading, wardrobe, profile, outfits, resolveTokens]
  );

  // Auto-seed when arriving with ?seed=wardrobe:id or ?seed=catalog:id
  useEffect(() => {
    if (!hydrated) return;
    const seed = searchParams?.get("seed");
    if (!seed || handledSeedRef.current === seed) return;
    handledSeedRef.current = seed;
    const [kind, id] = seed.split(":");
    if (!id) return;
    (async () => {
      let label = "this piece";
      let contextLine = "";
      if (kind === "wardrobe") {
        const w = wardrobe.find((x) => x.id === id);
        if (w) {
          label = w.name ?? w.category;
          contextLine = `WARDROBE_ITEM:${id} — ${label} · ${w.color ?? ""} ${w.category} · season ${w.season ?? "all"}.`;
        }
      } else if (kind === "catalog") {
        const items = await fetchCatalog([id]);
        const c = items[0];
        if (c) {
          label = c.title;
          contextLine = `CATALOG_ITEM:${id} — ${label} · ${c.color ?? ""} ${c.articleType ?? ""} · €${c.price ?? "?"}.`;
        }
      }
      const userPrompt = `Build me a complete outfit around ${label}. Use my wardrobe first; suggest catalog items only to fill gaps.`;
      // Strip the seed param out of the URL so refresh doesn't re-fire.
      const url = new URL(window.location.href);
      url.searchParams.delete("seed");
      router.replace(url.pathname + (url.search || "") + url.hash, { scroll: false });
      await send(userPrompt, contextLine);
    })();
  }, [hydrated, searchParams, wardrobe, fetchCatalog, send, router]);

  function clearChat() {
    if (!window.confirm("Clear the conversation?")) return;
    setMessages([]);
    setTrace([]);
    setResolvedByMsg({});
    setSavedMsgs(new Set());
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  function saveAsOutfit(msgId: string) {
    const resolved = resolvedByMsg[msgId] ?? [];
    if (resolved.length < 2) return;
    const name = window.prompt("Name this outfit", suggestedName(resolved))?.trim();
    if (!name) return;
    const outfit: Outfit = {
      id: crypto.randomUUID().slice(0, 8),
      name,
      items: resolved.map((r) => ({
        source: r.source,
        id: r.id,
        category:
          r.source === "wardrobe"
            ? (r.item as WardrobeItem).category
            : (r.item as CatalogItem).category ?? "other",
      })),
      notes: "Saved from the Stylist",
      createdAt: new Date().toISOString(),
    };
    addOutfit(outfit);
    setSavedMsgs((prev) => new Set(prev).add(msgId));
  }

  return (
    <div className="flex h-full flex-col px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-2 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-neutral-500">Stylist</p>
          <h1 className="text-2xl font-semibold">Multi-agent crew</h1>
          <p className="text-xs text-neutral-500">Stylist (Opus) · Critic (Haiku) · Synthesiser (Sonnet)</p>
        </div>
        <div className="flex gap-1">
          <button className="btn btn-outline !py-1.5 text-xs" onClick={() => setShowTrace((s) => !s)}>
            <Info className="h-3.5 w-3.5" /> {showTrace ? "Hide" : "Show"} trace
          </button>
          {messages.length > 0 && (
            <button
              className="btn btn-ghost !py-1.5 text-xs"
              onClick={clearChat}
              aria-label="Clear chat"
            >
              <RefreshCcw className="h-3.5 w-3.5" /> Clear
            </button>
          )}
        </div>
      </header>

      {messages.length === 0 && !loading && (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              className="card p-3 text-left text-sm hover:bg-brand-50"
              onClick={() => send(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto py-3">
        {messages.map((m) => (
          <div key={m.id}>
            <MessageBubble role={m.role}>
              {m.role === "assistant" ? parseReply(m.content).prose : m.content}
            </MessageBubble>
            {m.role === "assistant" && (
              <ResolvedItems
                items={resolvedByMsg[m.id] ?? []}
                onAddCart={(it) => {
                  if (it.source !== "catalog") return;
                  const c = it.item as CatalogItem;
                  cart.add({
                    source: "catalog",
                    id: c.id,
                    title: c.title,
                    price: c.price,
                    color: c.color,
                    condition: c.condition,
                    subcategory: c.subcategory,
                  });
                }}
                onToggleWish={(it) => {
                  if (it.source !== "catalog") return;
                  const c = it.item as CatalogItem;
                  if (wl.isWishlisted(c.id, "catalog")) wl.removeItem(c.id, "catalog");
                  else
                    wl.addItem({
                      source: "catalog",
                      id: c.id,
                      title: c.title,
                      price: c.price,
                      color: c.color,
                      condition: c.condition,
                    });
                }}
                isWishlisted={(id) => wl.isWishlisted(id, "catalog")}
                onSave={() => saveAsOutfit(m.id)}
                saved={savedMsgs.has(m.id)}
              />
            )}
          </div>
        ))}
        {loading && <MessageBubble role="assistant">Thinking across 3 Claude agents…</MessageBubble>}
        <div ref={endRef} />
      </div>

      {showTrace && trace.length > 0 && (
        <details className="mb-2 card p-3 text-xs" open>
          <summary className="cursor-pointer font-semibold">Agent trace</summary>
          <ol className="mt-2 space-y-2">
            {trace.map((t, i) => (
              <li key={i} className="rounded-xl bg-neutral-50 p-2">
                <p className="font-medium">
                  {t.agent}
                  {t.model && <span className="ml-2 text-[10px] font-normal text-neutral-500">{t.model}</span>}
                </p>
                {t.toolCalls && t.toolCalls.length > 0 && (
                  <ul className="mt-1 text-[11px] text-neutral-600">
                    {t.toolCalls.map((c, j) => (
                      <li key={j}>
                        → <code className="rounded bg-white px-1">{c.name}</code>
                        <span className="text-neutral-500"> {JSON.stringify(c.args)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-1 whitespace-pre-wrap text-[11px] text-neutral-700">{t.output}</p>
              </li>
            ))}
          </ol>
        </details>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="card flex items-center gap-2 p-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask me about outfits, your wardrobe, or what to wear…"
          className="flex-1 bg-transparent px-2 py-2 text-sm outline-none"
          disabled={loading}
        />
        <button className="btn btn-primary !px-3" type="submit" disabled={loading}>
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

function MessageBubble({ role, children }: { role: ChatMessage["role"]; children: React.ReactNode }) {
  const isUser = role === "user";
  return (
    <div className={"flex items-start gap-2 " + (isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="grid h-7 w-7 place-items-center rounded-full bg-brand-100 text-brand-700">
          <Bot className="h-3.5 w-3.5" />
        </div>
      )}
      <div
        className={
          "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm " +
          (isUser ? "bg-brand-600 text-white" : "bg-white text-neutral-900 ring-1 ring-black/5")
        }
      >
        {children}
      </div>
      {isUser && (
        <div className="grid h-7 w-7 place-items-center rounded-full bg-neutral-200 text-neutral-600">
          <User className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  );
}

function ResolvedItems({
  items,
  onAddCart,
  onToggleWish,
  isWishlisted,
  onSave,
  saved,
}: {
  items: ResolvedItem[];
  onAddCart: (it: ResolvedItem) => void;
  onToggleWish: (it: ResolvedItem) => void;
  isWishlisted: (id: string) => boolean;
  onSave: () => void;
  saved: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <div className="ml-9 mt-2 space-y-2">
      <ul className="grid grid-cols-2 gap-2">
        {items.map((r) => (
          <li key={`${r.source}-${r.id}`} className="card flex gap-2 p-2">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-neutral-50">
              {r.source === "wardrobe" ? (
                <Image
                  src={(r.item as WardrobeItem).imagePath}
                  alt={(r.item as WardrobeItem).name ?? (r.item as WardrobeItem).category}
                  fill
                  unoptimized
                  className="object-contain p-1"
                />
              ) : (
                <Image
                  src={imageUrl((r.item as CatalogItem).id)}
                  alt={(r.item as CatalogItem).title}
                  fill
                  unoptimized
                  className="object-cover"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium">
                {r.source === "wardrobe"
                  ? (r.item as WardrobeItem).name ?? (r.item as WardrobeItem).category
                  : truncate((r.item as CatalogItem).title, 34)}
              </p>
              <p className="mt-0.5 text-[10px] text-neutral-500">
                {r.source === "wardrobe"
                  ? "Your closet"
                  : `${(r.item as CatalogItem).color ?? "—"} · ${
                      (r.item as CatalogItem).price
                        ? formatPrice((r.item as CatalogItem).price!)
                        : "—"
                    }`}
              </p>
              {r.source === "catalog" && (
                <div className="mt-1 flex gap-1">
                  <button
                    type="button"
                    className="btn btn-outline !px-2 !py-0.5 text-[10px]"
                    onClick={() => onAddCart(r)}
                  >
                    Cart
                  </button>
                  <button
                    type="button"
                    className={
                      "btn !px-2 !py-0.5 text-[10px] " +
                      (isWishlisted((r.item as CatalogItem).id) ? "btn-primary" : "btn-outline")
                    }
                    onClick={() => onToggleWish(r)}
                  >
                    {isWishlisted((r.item as CatalogItem).id) ? "Saved" : "Save"}
                  </button>
                </div>
              )}
              {r.source === "wardrobe" && (
                <Link
                  href={`/wardrobe/${(r.item as WardrobeItem).id}`}
                  className="btn btn-outline mt-1 !px-2 !py-0.5 text-[10px]"
                >
                  Open
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
      {items.length >= 2 && (
        <button
          type="button"
          onClick={onSave}
          disabled={saved}
          className="btn btn-primary w-full !py-2 text-xs"
        >
          <Save className="h-3.5 w-3.5" /> {saved ? "Saved to My Outfits" : "Save as outfit"}
        </button>
      )}
    </div>
  );
}

function suggestedName(items: ResolvedItem[]): string {
  const first = items[0];
  if (!first) return "New outfit";
  const label =
    first.source === "wardrobe" ? (first.item as WardrobeItem).name : (first.item as CatalogItem).title;
  return `${truncate(label ?? "Outfit", 24)} look`;
}
