import React from "react";

interface GpsLabsLogoProps {
  className?: string;
}

export function GpsLabsLogo({ className = "h-5 w-5" }: GpsLabsLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Gps Labs"
    >
      <rect width="48" height="48" rx="13" fill="#115E59" />
      <circle
        cx="24"
        cy="24"
        r="12.5"
        stroke="#99F6E4"
        strokeWidth="2.5"
        strokeDasharray="6 4"
      />
      <path
        d="M24 14L27.5 20.5L34 24L27.5 27.5L24 34L20.5 27.5L14 24L20.5 20.5L24 14Z"
        fill="#FAF7F2"
      />
      <circle cx="34" cy="13.5" r="3" fill="#FDE68A" />
    </svg>
  );
}
