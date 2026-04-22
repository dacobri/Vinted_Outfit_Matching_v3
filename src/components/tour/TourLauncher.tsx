"use client";

import { HelpCircle } from "lucide-react";
import { useTour } from "./Tour";

export function TourLauncher() {
  const { start } = useTour();
  return (
    <button
      type="button"
      onClick={start}
      className="btn btn-outline !py-1.5 text-xs"
      aria-label="Start guided tour"
    >
      <HelpCircle className="h-4 w-4" />
      <span>Tour</span>
    </button>
  );
}
