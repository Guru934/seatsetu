import React from "react";

interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs ring-1 ring-teal-900/15">
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 10V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4" />
          <path d="M4 10h16a1 1 0 0 1 1 1v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a1 1 0 0 1 1-1Z" />
          <path d="M6 17v3" />
          <path d="M18 17v3" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="font-display text-[17px] font-semibold tracking-tight text-[#1C1917]">
            Seat<span className="text-teal-700">Setu</span>
          </div>
          <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#57534E]">
            by Gps Labs
          </div>
        </div>
      )}
    </div>
  );
}
