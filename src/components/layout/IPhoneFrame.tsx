"use client";

/**
 * iPhone-style frame adapted from the reference prototype
 * `talk_to_your_finances`. A single instance of `children` is rendered
 * — on mobile the shell CSS collapses to `display: contents` so nothing
 * is visible, on desktop (≥ 640 px) the shell shows the notch, status bar,
 * and home indicator around a fixed 420×min(900, 100vh-padding) screen.
 */

import type { ReactNode } from "react";

export function IPhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="iphone-outer">
      <div className="iphone-frame">
        <div className="iphone-notch" aria-hidden="true" />
        <div className="iphone-status-bar">
          <span>4:20</span>
          <div className="flex items-center gap-1 text-[10px]">
            <svg width="14" height="10" viewBox="0 0 16 12" fill="currentColor" className="opacity-80">
              <rect x="0" y="8" width="3" height="4" rx="0.5" />
              <rect x="4.5" y="5" width="3" height="7" rx="0.5" />
              <rect x="9" y="2" width="3" height="10" rx="0.5" />
              <rect x="13.5" y="0" width="2.5" height="12" rx="0.5" opacity="0.3" />
            </svg>
            <svg width="12" height="10" viewBox="0 0 24 20" fill="currentColor" className="opacity-80">
              <path d="M12 18a1.5 1.5 0 110 3 1.5 1.5 0 010-3z" />
              <path d="M8.1 15a5.5 5.5 0 017.8 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M4.9 11.5a10 10 0 0114.2 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M1.7 8a14.5 14.5 0 0120.6 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
            </svg>
            <div className="ml-0.5 flex items-center gap-0.5">
              <div className="flex h-[10px] w-[20px] items-center rounded-[2px] border border-current/80 p-[1px]">
                <div className="h-full w-[65%] rounded-[1px] bg-current" />
              </div>
            </div>
          </div>
        </div>
        <div className="iphone-screen">{children}</div>
        <div className="iphone-home" aria-hidden="true" />
      </div>
    </div>
  );
}
