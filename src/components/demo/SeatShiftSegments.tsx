"use client";

import React from "react";
import { IconBan } from "@/components/Icons";
import { ShiftSlotState } from "@/lib/seat-occupancy";
import { SeatStatus, Shift } from "@/lib/types";

interface SeatShiftSegmentsProps {
  shiftSlots: ShiftSlotState[];
  isFullDayHolder: boolean;
  compact?: boolean;
  activeShift?: Shift | null;
}

/**
 * Configurable shift occupancy bar/dots rendered inside each seat cell.
 * - <= 2 shifts: segmented horizontal bars (default: left = Morning, right = Evening)
 * - > 2 shifts: compact dots row so extra shifts fit cleanly
 */
export function SeatShiftSegments({
  shiftSlots,
  isFullDayHolder,
  compact = false,
  activeShift = null,
}: SeatShiftSegmentsProps) {
  if (shiftSlots.length === 0) return null;

  const useDots = shiftSlots.length > 2;

  return (
    <div
      className={`flex w-full items-center ${useDots ? "gap-1" : "gap-0.5"}`}
      aria-hidden="true"
    >
      {shiftSlots.map((slot) => {
        const booked = !slot.isFree;
        const isActive = activeShift === slot.shift;
        const fillClass = booked
          ? isFullDayHolder
            ? "bg-teal-800 border-teal-800"
            : slot.feeStatus === "expired"
            ? "bg-rose-600 border-rose-700"
            : slot.feeStatus === "expiring"
            ? "bg-[#D97706] border-[#B45309]"
            : "bg-teal-600 border-teal-700"
          : "bg-white/90 border border-dashed border-emerald-600/80";

        if (useDots) {
          return (
            <span
              key={slot.shift}
              className={`rounded-full transition ${
                compact ? "h-1.5 w-1.5" : "h-2 w-2"
              } ${fillClass} ${isActive ? "ring-1 ring-[#1C1917]" : ""}`}
            />
          );
        }

        return (
          <span
            key={slot.shift}
            className={`flex-1 rounded-[3px] transition ${
              compact ? "h-1.5" : "h-2"
            } ${fillClass} ${isActive ? "ring-1 ring-[#1C1917]/70" : ""}`}
          />
        );
      })}
    </div>
  );
}

export function FeeStatusIndicator({
  status,
  compact = false,
}: {
  status: Exclude<SeatStatus, "free" | "disabled">;
  compact?: boolean;
}) {
  const sizeClass = compact ? "h-2 w-2" : "h-2.5 w-2.5";
  if (status === "expired") {
    return (
      <span
        className={`inline-block shrink-0 rounded-[2px] bg-rose-700 ${sizeClass}`}
        aria-hidden="true"
      />
    );
  }
  if (status === "expiring") {
    return (
      <span
        className={`shrink-0 rotate-45 rounded-[2px] bg-[#B45309] ${sizeClass}`}
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className={`shrink-0 rounded-full bg-teal-700 ${sizeClass}`}
      aria-hidden="true"
    />
  );
}

export function SeatLegendSwatch({
  kind,
}: {
  kind: "free" | "half" | "full" | "expiring" | "expired" | "disabled";
}) {
  if (kind === "free") {
    return (
      <span
        className="inline-flex h-4 w-6 shrink-0 items-end rounded-[5px] border border-dashed border-emerald-600 bg-[#EFFAF5] p-[2px]"
        aria-hidden="true"
      >
        <span className="flex w-full gap-[1px]">
          <span className="h-1 flex-1 rounded-[1px] border border-dashed border-emerald-600/70 bg-white" />
          <span className="h-1 flex-1 rounded-[1px] border border-dashed border-emerald-600/70 bg-white" />
        </span>
      </span>
    );
  }
  if (kind === "half") {
    return (
      <span
        className="inline-flex h-4 w-6 shrink-0 items-end rounded-[5px] border border-teal-700/70 p-[2px]"
        style={{
          background:
            "linear-gradient(90deg, #CCFBF1 0%, #CCFBF1 50%, #F7FDFB 50%, #F7FDFB 100%)",
        }}
        aria-hidden="true"
      >
        <span className="flex w-full gap-[1px]">
          <span className="h-1 flex-1 rounded-[1px] bg-teal-700" />
          <span className="h-1 flex-1 rounded-[1px] border border-dashed border-emerald-600/80 bg-white" />
        </span>
      </span>
    );
  }
  if (kind === "full") {
    return (
      <span
        className="inline-flex h-4 w-6 shrink-0 items-end rounded-[5px] border border-teal-800 bg-teal-700 p-[2px]"
        aria-hidden="true"
      >
        <span className="flex w-full gap-[1px]">
          <span className="h-1 flex-1 rounded-[1px] bg-white/90" />
          <span className="h-1 flex-1 rounded-[1px] bg-white/90" />
        </span>
      </span>
    );
  }
  if (kind === "expiring") {
    return (
      <span
        className="inline-flex h-4 w-6 shrink-0 items-center justify-center rounded-[5px] border-2 border-[#D97706] bg-[#FEF6E4]"
        aria-hidden="true"
      >
        <span className="h-2 w-2 rotate-45 rounded-[1px] bg-[#B45309]" />
      </span>
    );
  }
  if (kind === "expired") {
    return (
      <span
        className="inline-flex h-4 w-6 shrink-0 items-center justify-center rounded-[5px] border-2 border-rose-700 bg-[#FDF0F2]"
        aria-hidden="true"
      >
        <span className="h-2 w-2 rounded-[1px] bg-rose-700" />
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-4 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[#A8A29E] bg-[#EFECE7]"
      aria-hidden="true"
    >
      <IconBan className="h-2.5 w-2.5 text-[#57534E]" />
    </span>
  );
}
