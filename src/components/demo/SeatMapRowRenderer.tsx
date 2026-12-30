"use client";

import React from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconBan } from "@/components/Icons";
import {
  formatRangeLabel,
  getRowSeatNumbers,
  getRowSides,
  getSeatSectionLabel,
} from "@/lib/layout";
import { SeatSlotInfo, getShiftLabel } from "@/lib/seat-utils";
import { Block, LibrarySettings, SeatRow, SeatStatus, Shift } from "@/lib/types";

export const SEAT_CARD_STYLES: Record<SeatStatus, string> = {
  free: "border border-dashed border-emerald-600 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100/70",
  occupied: "border border-[#8CB8B2] bg-[#EEF6F5] text-[#134E4A] hover:bg-[#dfeeec]",
  expiring: "border-2 border-[#D97706] bg-[#FEF6E4] text-[#78350F] hover:bg-[#fcecc5]",
  expired: "border-2 border-rose-700 bg-[#FDF0F2] text-[#881337] hover:bg-rose-100/80",
  disabled: "border border-[#A8A29E] bg-[#EFECE7] text-[#57534E] cursor-pointer",
};

export function SeatStatusIndicator({ status }: { status: SeatStatus }) {
  if (status === "free") {
    return (
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-emerald-600 bg-white"
        aria-hidden="true"
      />
    );
  }
  if (status === "occupied") {
    return (
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full bg-teal-700"
        aria-hidden="true"
      />
    );
  }
  if (status === "expiring") {
    return (
      <span
        className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px] bg-[#B45309]"
        aria-hidden="true"
      />
    );
  }
  if (status === "expired") {
    return (
      <span
        className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-rose-700"
        aria-hidden="true"
      />
    );
  }
  return <IconBan className="h-3 w-3 shrink-0 text-[#57534E]" aria-hidden="true" />;
}

interface SeatCellProps {
  slot: SeatSlotInfo;
  settings: LibrarySettings;
  block: Block;
  effectiveShift: Shift;
  isSelected: boolean;
  isRangeAnchor: boolean;
  selectMode: boolean;
  cabinStyle?: boolean;
  onTap: (blockId: string, seatNumber: number) => void;
}

export function SeatCell({
  slot,
  settings,
  block,
  effectiveShift,
  isSelected,
  isRangeAnchor,
  selectMode,
  cabinStyle = false,
  onTap,
}: SeatCellProps) {
  const { t } = useLanguage();
  const firstName = slot.occupant?.name.split(" ")[0] ?? "";
  const hasOtherShift =
    effectiveShift !== "full_day" &&
    slot.isAvailableForShift &&
    slot.allOccupants.length > 0;
  const perSeatLabel = block.seatSections?.[String(slot.seatNumber)]?.trim();
  const effectiveSection = getSeatSectionLabel(block, slot.seatNumber);

  const selectionRing = isSelected
    ? "ring-2 ring-teal-700 ring-offset-1 ring-offset-white z-10"
    : isRangeAnchor
    ? "ring-2 ring-[#B45309] ring-offset-1 ring-offset-white z-10"
    : "";

  return (
    <button
      type="button"
      onClick={() => onTap(slot.blockId, slot.seatNumber)}
      aria-pressed={selectMode ? isSelected : undefined}
      aria-label={`${t.common.seat} ${slot.displayLabel}, ${slot.status}${
        slot.occupant ? `, ${slot.occupant.name}` : ""
      }${effectiveSection ? `, ${effectiveSection}` : ""}`}
      style={
        slot.isDisabled
          ? {
              backgroundImage:
                "repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(87,83,78,0.12) 5px, rgba(87,83,78,0.12) 10px)",
            }
          : undefined
      }
      className={`relative flex min-h-[60px] min-w-[54px] flex-col items-start justify-between p-1.5 text-left transition active:scale-[0.97] sm:min-h-[68px] sm:min-w-[66px] sm:p-2 ${
        cabinStyle ? "rounded-none border-0 border-r-2 border-[#A8A29E] last:border-r-0" : "rounded-xl"
      } ${SEAT_CARD_STYLES[slot.status]} ${selectionRing}`}
    >
      <div className="flex w-full items-center justify-between gap-1">
        <span
          className={`truncate text-xs font-bold sm:text-[13px] ${
            slot.isDisabled ? "line-through" : ""
          }`}
        >
          {slot.displayLabel}
        </span>
        <SeatStatusIndicator status={slot.status} />
      </div>

      {perSeatLabel && (
        <span className="max-w-full truncate rounded bg-white/90 px-1 py-0.5 text-[9px] font-bold leading-none text-teal-800">
          {perSeatLabel}
        </span>
      )}

      {slot.isDisabled ? (
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
          {t.seatMap.statusBlocked}
        </p>
      ) : slot.occupant ? (
        <div className="w-full">
          <p className="truncate text-[10px] font-semibold leading-tight sm:text-[11px]">
            {firstName}
          </p>
          <p className="truncate text-[9px] opacity-80 sm:text-[10px]">
            {slot.occupant.examTarget}
          </p>
        </div>
      ) : (
        <div className="w-full">
          <p className="text-[10px] font-semibold sm:text-[11px]">
            {t.seatMap.statusFree}
          </p>
          {hasOtherShift && (
            <p className="truncate text-[9px] opacity-80 sm:text-[10px]">
              {slot.allOccupants.length === 1
                ? t.seatMap.statusOtherOcc(
                    getShiftLabel(settings, slot.allOccupants[0].shift)[0]
                  )
                : t.seatMap.statusShared}
            </p>
          )}
        </div>
      )}
    </button>
  );
}

interface SeatMapRowRendererProps {
  row: SeatRow;
  block: Block;
  settings: LibrarySettings;
  effectiveShift: Shift;
  slotByNumber: Map<number, SeatSlotInfo>;
  selectMode: boolean;
  selectedBlockId: string | null;
  selectedSet: Set<number>;
  rangeAnchorSeat: number | null;
  onTapSeat: (blockId: string, seatNumber: number) => void;
}

export function SeatMapRowRenderer({
  row,
  block,
  settings,
  effectiveShift,
  slotByNumber,
  selectMode,
  selectedBlockId,
  selectedSet,
  rangeAnchorSeat,
  onTapSeat,
}: SeatMapRowRendererProps) {
  const { t } = useLanguage();
  const { sideA, sideB } = getRowSides(row);
  const allNums = getRowSeatNumbers(row);
  const rangeText = formatRangeLabel(block.seatPrefix, allNums);
  const isThisBlockSelected = selectedBlockId === block.id;

  const renderCell = (num: number, cabinStyle = false) => {
    const slot = slotByNumber.get(num);
    if (!slot) return null;
    return (
      <SeatCell
        key={slot.seatId}
        slot={slot}
        settings={settings}
        block={block}
        effectiveShift={effectiveShift}
        selectMode={selectMode}
        isSelected={isThisBlockSelected && selectedSet.has(num)}
        isRangeAnchor={isThisBlockSelected && rangeAnchorSeat === num}
        cabinStyle={cabinStyle}
        onTap={onTapSeat}
      />
    );
  };

  if (row.layoutType === "double") {
    return (
      <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/60 p-2.5 sm:p-3">
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="min-w-max space-y-2">
            {/* Side A (top, ascending left -> right) */}
            <div className="flex items-center gap-1.5">
              {sideA.map((num) => renderCell(num))}
            </div>

            {/* Physical Table Strip */}
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#D6CFC2] bg-[#F4EFE6] px-3 py-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#1C1917]">
                  {t.layout.tableRange(row.name, rangeText)}
                </span>
                {row.sectionLabel && (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-[#CCE3DF]">
                    {row.sectionLabel}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium uppercase tracking-wide text-[#57534E]">
                {t.layout.typeDoubleShort} · {sideA.length}+{sideB.length}
              </span>
            </div>

            {/* Side B (bottom, reversed right -> left so seats face across the table) */}
            <div className="flex items-center gap-1.5">
              {sideB.map((num) => renderCell(num))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (row.layoutType === "cabin") {
    return (
      <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/60 p-2.5 sm:p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#1C1917]">
              {t.layout.tableRange(row.name, rangeText)}
            </span>
            {row.sectionLabel && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-[#CCE3DF]">
                {row.sectionLabel}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium uppercase tracking-wide text-[#57534E]">
            {t.layout.typeCabinShort} · {sideA.length}
          </span>
        </div>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="inline-flex min-w-max overflow-hidden rounded-xl border-2 border-[#A8A29E] bg-white">
            {sideA.map((num) => renderCell(num, true))}
          </div>
        </div>
      </div>
    );
  }

  // single wall row
  return (
    <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/60 p-2.5 sm:p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#1C1917]">
            {t.layout.tableRange(row.name, rangeText)}
          </span>
          {row.sectionLabel && (
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-[#CCE3DF]">
              {row.sectionLabel}
            </span>
          )}
        </div>
        <span className="text-[10px] font-medium uppercase tracking-wide text-[#57534E]">
          {t.layout.wallLabel} · {sideA.length}
        </span>
      </div>
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <div className="inline-flex min-w-max flex-col gap-1.5">
          <div className="h-1.5 w-full rounded-full bg-[#D6CFC2]" aria-hidden="true" />
          <div className="flex items-center gap-1.5">
            {sideA.map((num) => renderCell(num))}
          </div>
        </div>
      </div>
    </div>
  );
}
