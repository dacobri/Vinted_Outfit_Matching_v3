"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

/**
 * Minimal in-house tour — no third-party dependency. Written after Onborda
 * kept racing on the `pointerPosition` compute and silently refused to mount
 * the card. This component:
 *   - owns its own `active/step` state (no external context race),
 *   - queries the target on every step change AND on every window resize,
 *   - retries up to 10× @ 50 ms if the target isn't in the DOM yet (covers
 *     the auto-start-after-route-change case),
 *   - listens for Escape + overlay click + × button,
 *   - guarantees the tooltip renders even when the target cannot be found
 *     (falls back to a centered card).
 */

export interface TourStep {
  title: string;
  body: string;
  /** CSS selector for the element to spotlight. Falls back to centered card. */
  target?: string;
  /** Preferred side for the tooltip relative to the target. */
  side?: "top" | "bottom";
}

interface TourCtx {
  steps: TourStep[];
  active: boolean;
  index: number;
  start: () => void;
  stop: () => void;
  next: () => void;
  prev: () => void;
}

const Ctx = createContext<TourCtx | null>(null);

export function useTour() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTour must be used inside TourProvider");
  return ctx;
}

export function TourProvider({
  steps,
  children,
}: {
  steps: TourStep[];
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);

  const start = useCallback(() => {
    setIndex(0);
    setActive(true);
  }, []);
  const stop = useCallback(() => setActive(false), []);
  const next = useCallback(() => {
    setIndex((i) => {
      if (i + 1 >= steps.length) {
        setActive(false);
        return i;
      }
      return i + 1;
    });
  }, [steps.length]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  const value = useMemo<TourCtx>(
    () => ({ steps, active, index, start, stop, next, prev }),
    [steps, active, index, start, stop, next, prev]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {active && <TourOverlay />}
    </Ctx.Provider>
  );
}

function TourOverlay() {
  const { steps, index, stop, next, prev } = useTour();
  const step = steps[index];
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Resolve the target element with retries — handles the case where the
  // tour fires before Next.js has painted the page.
  useLayoutEffect(() => {
    if (!step) return;
    let attempts = 0;
    let frame = 0;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const el = step.target ? document.querySelector<HTMLElement>(step.target) : null;
      if (el) {
        el.scrollIntoView({ block: "nearest", behavior: "auto" });
        setRect(el.getBoundingClientRect());
      } else if (attempts < 10) {
        attempts += 1;
        frame = window.setTimeout(measure, 50);
      } else {
        setRect(null); // Fall back to centered card
      }
    };
    measure();
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      cancelled = true;
      window.clearTimeout(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [step, index]);

  // Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stop, next, prev]);

  if (!mounted || !step) return null;

  const pad = 8;
  const tooltipMaxWidth = 320;
  const vp = viewport ?? { w: window.innerWidth, h: window.innerHeight };
  const isLast = index === steps.length - 1;

  const tooltipStyle = computeTooltipPos(rect, vp, pad, tooltipMaxWidth, step.side);
  const spotlight = rect
    ? {
        top: Math.max(0, rect.top - pad),
        left: Math.max(0, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      }
    : null;

  return createPortal(
    <div className="fixed inset-0 z-[1000]" role="dialog" aria-modal="true">
      {/* Dim overlay (click outside target to skip) */}
      <button
        type="button"
        aria-label="Skip tour"
        onClick={stop}
        className="absolute inset-0 bg-black/50"
      />
      {/* Spotlight hole */}
      {spotlight && (
        <div
          className="pointer-events-none absolute rounded-xl ring-4 ring-brand-400/70 transition-all duration-200"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)",
          }}
        />
      )}
      {/* Tooltip card */}
      <div
        className="absolute animate-fade-in rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-black/10"
        style={tooltipStyle}
      >
        <button
          type="button"
          onClick={stop}
          aria-label="Skip"
          className="absolute right-2 top-2 rounded-full p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        >
          <X className="h-4 w-4" />
        </button>
        <h3 className="pr-6 text-base font-semibold">{step.title}</h3>
        <p className="mt-1 text-sm leading-snug text-neutral-700">{step.body}</p>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[11px] font-medium text-neutral-400">
            {index + 1} / {steps.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={stop}
              className="btn btn-ghost !py-1.5 text-xs"
            >
              Skip
            </button>
            {index > 0 && (
              <button
                type="button"
                onClick={prev}
                className="btn btn-outline !py-1.5 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={next}
              className="btn btn-primary !py-1.5 text-xs"
            >
              {isLast ? "Done" : (
                <>
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function computeTooltipPos(
  rect: DOMRect | null,
  vp: { w: number; h: number },
  pad: number,
  maxW: number,
  preferredSide: TourStep["side"] = "top"
): React.CSSProperties {
  // Centered fallback when no target.
  if (!rect) {
    return {
      top: vp.h / 2,
      left: vp.w / 2,
      transform: "translate(-50%, -50%)",
      width: Math.min(maxW, vp.w - 24),
    };
  }
  const width = Math.min(maxW, vp.w - 24);
  // Rough minimum reserve for a step's worth of content. Only used to decide
  // which side of the target the tooltip goes on — the actual placement
  // anchors by edge so the natural height is always respected.
  const MIN_RESERVE = 140;
  const spaceAbove = rect.top - 16;
  const spaceBelow = vp.h - rect.bottom - 16;
  const placeAbove = preferredSide === "top" ? spaceAbove > MIN_RESERVE : spaceBelow <= MIN_RESERVE;

  const centerX = rect.left + rect.width / 2;
  let left = centerX - width / 2;
  if (left < 12) left = 12;
  if (left + width > vp.w - 12) left = vp.w - 12 - width;

  // Anchor by the edge facing the target (bottom when above, top when below)
  // so the tooltip's own height never overlaps the target. Previous code
  // subtracted a hard-coded 140-px estimate and overlapped the nav when the
  // content ran longer than that.
  if (placeAbove) {
    return { bottom: vp.h - rect.top + pad, left, width };
  }
  return { top: rect.bottom + pad, left, width };
}
