"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { useProfile } from "@/lib/store";
import type { Profile } from "@/lib/types";

const STYLE_OPTIONS = [
  "Casual", "Formal", "Streetwear", "Minimalist", "Bohemian",
  "Sporty", "Classic", "Preppy", "Vintage", "Avant-garde",
];
const COLOUR_OPTIONS = [
  "Black", "White", "Navy", "Grey", "Beige", "Brown", "Red",
  "Green", "Blue", "Pink", "Yellow", "Purple", "Orange", "Teal",
  "Burgundy", "Olive",
];

const COLOUR_HEX: Record<string, string> = {
  Black: "#111", White: "#f4f4f4", Navy: "#1e3a8a", Grey: "#6b7280",
  Beige: "#e6d6b6", Brown: "#7c4a23", Red: "#dc2626", Green: "#15803d",
  Blue: "#2563eb", Pink: "#ec4899", Yellow: "#facc15", Purple: "#9333ea",
  Orange: "#ea580c", Teal: "#0d9488", Burgundy: "#7f1d1d", Olive: "#4d7c0f",
};

const TOP_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const BOTTOM_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const SHOE_SIZES = ["EU 36", "EU 37", "EU 38", "EU 39", "EU 40", "EU 41", "EU 42", "EU 43", "EU 44", "EU 45", "EU 46", "EU 47", "EU 48"];

export default function ProfilePage() {
  const { profile, save } = useProfile();
  const [form, setForm] = useState<Profile>(profile);
  const [msg, setMsg] = useState("");

  useEffect(() => setForm(profile), [profile]);

  function update<K extends keyof Profile>(k: K, v: Profile[K]) {
    setForm((prev) => ({ ...prev, [k]: v }));
  }

  function updateSize(k: "top" | "bottom" | "shoes", v: string) {
    setForm((prev) => ({ ...prev, sizes: { ...prev.sizes, [k]: v } }));
  }

  function toggleList(key: "stylePreferences" | "favoriteColors", value: string) {
    const list = form[key] ?? [];
    const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
    setForm((prev) => ({ ...prev, [key]: next }));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    save(form);
    setMsg("Profile saved");
    setTimeout(() => setMsg(""), 2000);
  }

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3">
        <p className="text-xs uppercase tracking-widest text-neutral-500">Profile</p>
        <h1 className="text-2xl font-semibold">Your style preferences</h1>
        <p className="text-xs text-neutral-500">
          The stylist uses this to personalise every recommendation.
        </p>
      </header>

      <form onSubmit={onSubmit} className="space-y-3">
        <Section title="About you">
          <Field label="Name">
            <input
              className="input"
              value={form.name ?? ""}
              onChange={(e) => update("name", e.target.value)}
              placeholder="First name"
            />
          </Field>
          <Field label="City">
            <input
              className="input"
              value={form.city ?? ""}
              onChange={(e) => update("city", e.target.value)}
              placeholder="Barcelona"
            />
          </Field>
          <Field label="Shop as">
            <select
              className="input"
              value={form.gender ?? "Unisex"}
              onChange={(e) => update("gender", e.target.value as Profile["gender"])}
            >
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="Unisex">Unisex</option>
              <option value="Non-binary">Non-binary</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </Field>
        </Section>

        <Section title="Sizes">
          <Field label="Top">
            <select
              className="input"
              value={form.sizes?.top ?? "M"}
              onChange={(e) => updateSize("top", e.target.value)}
            >
              {TOP_SIZES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Bottom">
            <select
              className="input"
              value={form.sizes?.bottom ?? "M"}
              onChange={(e) => updateSize("bottom", e.target.value)}
            >
              {BOTTOM_SIZES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Shoes">
            <select
              className="input"
              value={form.sizes?.shoes ?? "EU 42"}
              onChange={(e) => updateSize("shoes", e.target.value)}
            >
              {SHOE_SIZES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </Section>

        <section className="card p-3">
          <h2 className="text-sm font-semibold">Style preferences</h2>
          <p className="text-xs text-neutral-500">Pick as many as feel like you.</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {STYLE_OPTIONS.map((s) => {
              const on = (form.stylePreferences ?? []).includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleList("stylePreferences", s)}
                  className={
                    "rounded-full px-3 py-1 text-xs font-medium ring-1 transition " +
                    (on ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-neutral-700 ring-neutral-200")
                  }
                >
                  {s}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card p-3">
          <h2 className="text-sm font-semibold">Favourite colours</h2>
          <p className="text-xs text-neutral-500">Used to bias matching and recommendations.</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {COLOUR_OPTIONS.map((c) => {
              const on = (form.favoriteColors ?? []).includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleList("favoriteColors", c)}
                  className={
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition " +
                    (on ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-neutral-700 ring-neutral-200")
                  }
                >
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-black/10"
                    style={{ background: COLOUR_HEX[c] ?? "#999" }}
                  />
                  {c}
                </button>
              );
            })}
          </div>
        </section>

        <div className="sticky bottom-24 mt-3 flex items-center gap-2">
          <button type="submit" className="btn btn-primary flex-1">
            <Save className="h-4 w-4" /> Save profile
          </button>
          {msg && <span className="text-xs font-medium text-brand-700">{msg}</span>}
        </div>
      </form>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-3">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs text-neutral-600">
      <span className="mb-0.5 block">{label}</span>
      {children}
    </label>
  );
}
