"use client";

import { useEffect } from "react";
import { useTour } from "./Tour";

/**
 * Auto-start the main tour the first time the user arrives at Home from the
 * Welcome page. The `voma3:just-entered` sessionStorage flag is set by
 * `/welcome`'s "Let's get started" CTA and consumed here so reloads don't
 * re-trigger.
 *
 * STRICT-MODE NOTE: we deliberately do NOT return a `clearTimeout` cleanup.
 * In development React double-invokes effects; a cleanup that clears the
 * timer would make the second mount kill the first mount's pending
 * `start()` call, and the flag would already be gone on the second pass —
 * net result, tour never fires. A fire-and-forget timer is safe here
 * because `start()` just sets state on the always-mounted TourProvider
 * (the caller's unmount doesn't interfere).
 */
export function AutoStartTour() {
  const { start } = useTour();
  useEffect(() => {
    try {
      if (!window.sessionStorage.getItem("voma3:just-entered")) return;
      window.sessionStorage.removeItem("voma3:just-entered");
      window.setTimeout(() => start(), 300);
    } catch {
      /* storage blocked — silently ignore */
    }
  }, [start]);
  return null;
}
