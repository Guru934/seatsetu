"use client";

import React, { useRef } from "react";
import { IconCalendar } from "@/components/Icons";
import { formatDateDMY } from "@/lib/date";

interface DateInputProps {
  value: string;
  onChange: (isoDate: string) => void;
  className?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  ariaLabel?: string;
}

/**
 * Date picker that always displays DD/MM/YYYY to Indian users regardless of
 * browser/OS locale while keeping the underlying value and onChange strictly
 * ISO YYYY-MM-DD.
 */
export function DateInput({
  value,
  onChange,
  className = "min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm",
  placeholder = "DD/MM/YYYY",
  min,
  max,
  disabled = false,
  required = false,
  ariaLabel,
}: DateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const display = formatDateDMY(value);

  const openPicker = () => {
    if (disabled) return;
    const el = inputRef.current;
    if (!el) return;
    try {
      el.showPicker?.();
    } catch {
      // Browsers without showPicker or restricted gestures still handle native click/focus.
    }
  };

  return (
    <div
      className={`relative flex items-center justify-between gap-2 transition focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/15 ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      } ${className}`}
    >
      <span
        className={`truncate tabular-nums ${
          display ? "text-[#1C1917]" : "text-[#78716C]"
        }`}
      >
        {display || placeholder}
      </span>
      <IconCalendar className="h-4 w-4 shrink-0 text-[#57534E]" />
      <input
        ref={inputRef}
        type="date"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        required={required}
        aria-label={ariaLabel}
        onClick={openPicker}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
    </div>
  );
}
