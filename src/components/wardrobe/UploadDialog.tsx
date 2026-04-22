"use client";

import { useEffect, useRef, useState } from "react";
import { X, Upload, Wand2, Check } from "lucide-react";
import Image from "next/image";
import { useWardrobe } from "@/lib/store";
import type { WardrobeItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onClose: () => void;
}

type Step = "pick" | "removing" | "tagging" | "confirm";

export function UploadDialog({ open, onClose }: Props) {
  const { add } = useWardrobe();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("pick");
  const [processed, setProcessed] = useState<string | null>(null);
  const [tags, setTags] = useState<Partial<WardrobeItem>>({});
  const [error, setError] = useState<string | null>(null);
  const [useGpu, setUseGpu] = useState<boolean>(true);

  useEffect(() => {
    if (!open) {
      setStep("pick");
      setProcessed(null);
      setTags({});
      setError(null);
    }
  }, [open]);

  async function handleFile(file: File) {
    setError(null);
    setStep("removing");
    try {
      // Load from jsDelivr to bypass the Next.js webpack bundler — the
      // package ships raw ONNX/WASM modules that Terser refuses to minify.
      const moduleUrl =
        "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/dist/browser.mjs";
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mod: any = await import(/* webpackIgnore: true */ moduleUrl);
      const removeBackground = mod.removeBackground ?? mod.default?.removeBackground;
      if (!removeBackground) throw new Error("removeBackground not found");
      const blob: Blob = await removeBackground(file, {
        output: { format: "image/png", quality: 0.9 },
        publicPath: "https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/",
      });
      const dataUrl = await blobToDataUrl(blob);
      setProcessed(dataUrl);
      setStep("tagging");
      await runTagging(dataUrl);
    } catch (err) {
      console.error(err);
      setError("Background removal failed — falling back to original image.");
      const dataUrl = await blobToDataUrl(file);
      setProcessed(dataUrl);
      setStep("tagging");
      await runTagging(dataUrl);
    }
  }

  async function runTagging(dataUrl: string) {
    try {
      const res = await fetch("/api/tag-garment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });
      if (!res.ok) throw new Error("tagging_failed");
      const json = (await res.json()) as Partial<WardrobeItem>;
      setTags(json);
    } catch {
      setTags({ category: "top", color: "Unknown" });
    } finally {
      setStep("confirm");
    }
  }

  function handleSave() {
    if (!processed) return;
    const id = crypto.randomUUID().slice(0, 8);
    const item: WardrobeItem = {
      id,
      name: tags.name ?? `${tags.color ?? ""} ${tags.category ?? "garment"}`.trim(),
      category: (tags.category as WardrobeItem["category"]) ?? "top",
      color: tags.color,
      pattern: tags.pattern,
      material: tags.material,
      season: (tags.season as WardrobeItem["season"]) ?? "all",
      occasion: (tags.occasion as WardrobeItem["occasion"]) ?? "casual",
      imagePath: processed,
      createdAt: new Date().toISOString(),
    };
    add(item);
    onClose();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="w-full rounded-t-3xl bg-white p-5 shadow-2xl animate-slide-up sm:mx-auto sm:max-w-xl sm:rounded-3xl sm:mb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Add garment</h2>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-neutral-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </header>

        {step === "pick" && (
          <div className="space-y-3">
            <p className="text-sm text-neutral-600">
              Upload a photo. The background is removed on-device with WebGPU, then Claude Vision auto-tags attributes.
            </p>
            <label className="flex items-center gap-2 text-xs text-neutral-600">
              <input type="checkbox" checked={useGpu} onChange={(e) => setUseGpu(e.target.checked)} />
              Prefer GPU (falls back to CPU automatically if unsupported)
            </label>
            <div
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-200 p-6 text-center"
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              onDragOver={(e) => e.preventDefault()}
            >
              <Upload className="h-8 w-8 text-neutral-400" />
              <p className="text-sm text-neutral-600">Drop a photo here, or</p>
              <button className="btn btn-primary" onClick={() => inputRef.current?.click()}>
                Choose file
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        )}

        {(step === "removing" || step === "tagging") && (
          <ProcessingBlock step={step} preview={processed} />
        )}

        {step === "confirm" && processed && (
          <div className="space-y-3">
            <div className="relative mx-auto aspect-[3/4] w-48 overflow-hidden rounded-2xl bg-neutral-50">
              <Image src={processed} alt="preview" fill unoptimized className="object-contain p-2" />
            </div>
            <GarmentForm tags={tags} onChange={setTags} />
            <div className="flex gap-2">
              <button className="btn btn-outline flex-1" onClick={() => setStep("pick")}>
                Retry
              </button>
              <button className="btn btn-primary flex-1" onClick={handleSave}>
                <Check className="h-4 w-4" /> Save to closet
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProcessingBlock({ step, preview }: { step: Step; preview: string | null }) {
  return (
    <div className="space-y-3">
      <div className="grid place-items-center rounded-2xl bg-neutral-50 p-6">
        {preview ? (
          <Image src={preview} alt="processing" width={160} height={200} unoptimized className="object-contain" />
        ) : (
          <div className="h-40 w-32 animate-pulse rounded-lg bg-neutral-200" />
        )}
      </div>
      <div className="flex items-center gap-3 rounded-2xl bg-brand-50 p-3 text-sm text-brand-800">
        <Wand2 className="h-4 w-4" />
        <span>
          {step === "removing" ? "Removing background on-device…" : "Tagging attributes with Claude Vision…"}
        </span>
      </div>
    </div>
  );
}

function GarmentForm({
  tags,
  onChange,
}: {
  tags: Partial<WardrobeItem>;
  onChange: (t: Partial<WardrobeItem>) => void;
}) {
  const set = <K extends keyof WardrobeItem>(k: K, v: WardrobeItem[K]) => onChange({ ...tags, [k]: v });
  return (
    <div className="grid grid-cols-2 gap-2">
      <Field label="Name">
        <input
          className="input"
          value={tags.name ?? ""}
          onChange={(e) => set("name", e.target.value)}
          placeholder="e.g. Navy Hoodie"
        />
      </Field>
      <Field label="Category">
        <select
          className="input"
          value={(tags.category as string) ?? "top"}
          onChange={(e) => set("category", e.target.value as WardrobeItem["category"])}
        >
          {["top", "bottom", "outerwear", "dress", "shoes", "accessory", "bag", "other"].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Color">
        <input className="input" value={tags.color ?? ""} onChange={(e) => set("color", e.target.value)} />
      </Field>
      <Field label="Season">
        <select
          className="input"
          value={(tags.season as string) ?? "all"}
          onChange={(e) => set("season", e.target.value as WardrobeItem["season"])}
        >
          {["all", "spring", "summer", "autumn", "winter"].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Occasion">
        <select
          className="input"
          value={(tags.occasion as string) ?? "casual"}
          onChange={(e) => set("occasion", e.target.value as WardrobeItem["occasion"])}
        >
          {["casual", "work", "formal", "sport", "evening", "any"].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Material">
        <input
          className="input"
          value={tags.material ?? ""}
          onChange={(e) => set("material", e.target.value)}
          placeholder="Cotton, wool…"
        />
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="col-span-1 block text-xs text-neutral-600">
      <span className="mb-0.5 block">{label}</span>
      {children}
    </label>
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
