import React from "react";

interface SeatSetuMarkProps {
  className?: string;
}

export function SeatSetuMark({ className = "h-9 w-9" }: SeatSetuMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="48" height="48" rx="13" fill="#0F766E" />
      <path
        d="M10 31C10 21.5 16.3 15 24 15C31.7 15 38 21.5 38 31"
        stroke="#FFFFFF"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M10 31H38"
        stroke="#99F6E4"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="19" cy="24.5" r="3" fill="#FAF7F2" />
      <circle cx="29" cy="24.5" r="3" fill="#FDE68A" />
    </svg>
  );
}

interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <SeatSetuMark className="h-9 w-9 shrink-0 shadow-xs" />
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
