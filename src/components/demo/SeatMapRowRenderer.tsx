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
import {
  SeatOccupancySummary,
  getFeeStatusForView,
  getPrimaryOccupantForView,
} from "@/lib/seat-occupancy";
import { getShiftLabel } from "@/lib/seat-utils";
import {
  Block,
  LibrarySettings,
  SeatMapDensity,
  SeatRow,
  ShiftViewMode,
} from "@/lib/types";
import { FeeStatusIndicator, SeatShiftSegments } from "./SeatShiftSegments";

interface SeatCellProps {
  summary: SeatOccupancySummary;
  settings: LibrarySettings;
  block: Block;
  viewMode: ShiftViewMode;
  density: SeatMapDensity;
  isSelected: boolean;
  isRangeAnchor: boolean;
  isDimmed: boolean;
  isHighlighted: boolean;
  selectMode: boolean;
  cabinStyle?: boolean;
  onTap: (blockId: string, seatNumber: number) => void;
}

export function SeatCell({
  summary,
  settings,
  block,
  viewMode,
  density,
  isSelected,
  isRangeAnchor,
  isDimmed,
  isHighlighted,
  selectMode,
  cabinStyle = false,
  onTap,
}: SeatCellProps) {
  const { t } = useLanguage();
  const isCompact = density === "compact";
  const perSeatLabel = block.seatSections?.[String(summary.seatNumber)]?.trim();
  const effectiveSection = getSeatSectionLabel(block, summary.seatNumber);

  const primaryOccupant = getPrimaryOccupantForView(summary, viewMode);
  const viewFeeStatus = getFeeStatusForView(summary, viewMode);
  const activeShift = viewMode === "all" || viewMode === "full_day" ? null : viewMode;

  const isShiftFree =
    !summary.isDisabled &&
    (viewMode === "all"
      ? summary.occupancyState === "free"
      : viewMode === "full_day"
      ? summary.isFullDayFree
      : summary.shiftSlots.find((s) => s.shift === viewMode)?.isFree ?? false);

  const showFullBadge =
    !summary.isDisabled &&
    summary.fullDayOccupant !== null &&
    (viewMode === "all" || viewMode === "full_day");

  const showHalfBadge =
    !summary.isDisabled &&
    summary.occupancyState === "half" &&
    viewMode === "all";

  // Visual style logic:
  // 1. Occupancy fill/border (free / half / full / disabled)
  // 2. Fee status border overlay (expired rose / expiring amber) so BOTH are clear
  let surfaceClass = "";
  let inlineStyle: React.CSSProperties | undefined = undefined;

  if (summary.isDisabled) {
    surfaceClass = "border border-[#A8A29E] bg-[#EFECE7] text-[#57534E]";
    inlineStyle = {
      backgroundImage:
        "repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(87,83,78,0.12) 5px, rgba(87,83,78,0.12) 10px)",
    };
  } else if (viewMode === "all") {
    if (summary.occupancyState === "free") {
      surfaceClass =
        "border border-dashed border-emerald-600 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100/70";
    } else if (summary.occupancyState === "half") {
      // Clear split background: left half teal-tinted (booked), right half light (free)
      surfaceClass =
        "border border-teal-700/75 text-[#134E4A] hover:brightness-[0.98]";
      inlineStyle = {
        background:
          "linear-gradient(100deg, #CCFBF1 0%, #CCFBF1 50%, #F7FDFB 50%, #F7FDFB 100%)",
      };
    } else {
      // Full booked: solid teal fill
      surfaceClass =
        "border border-teal-800 bg-teal-700 text-white hover:bg-teal-800";
    }

    // Fee status border override (keeps occupancy fill visible inside!)
    if (viewFeeStatus === "expired") {
      surfaceClass += " ring-2 ring-rose-600 ring-inset";
      if (summary.occupancyState !== "full") {
        surfaceClass = surfaceClass
          .replace("border-teal-700/75", "border-2 border-rose-700")
          .replace("border-dashed border-emerald-600", "border-2 border-rose-700");
      }
    } else if (viewFeeStatus === "expiring") {
      surfaceClass += " ring-2 ring-[#D97706] ring-inset";
      if (summary.occupancyState !== "full") {
        surfaceClass = surfaceClass
          .replace("border-teal-700/75", "border-2 border-[#D97706]")
          .replace("border-dashed border-emerald-600", "border-2 border-[#D97706]");
      }
    }
  } else {
    // Specific shift tab selected: primary status for that shift, segments still show other shifts
    if (isShiftFree) {
      if (summary.occupancyState === "half") {
        // Free in this shift, but booked in another shift
        surfaceClass =
          "border border-dashed border-teal-600 text-[#065F46] hover:brightness-[0.98]";
        inlineStyle = {
          background:
            "linear-gradient(100deg, #E6F7F4 0%, #E6F7F4 42%, #F7FDFB 42%, #F7FDFB 100%)",
        };
      } else {
        surfaceClass =
          "border border-dashed border-emerald-600 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100/70";
      }
    } else if (viewFeeStatus === "expired") {
      surfaceClass =
        "border-2 border-rose-700 bg-[#FDF0F2] text-[#881337] hover:bg-rose-100/80";
    } else if (viewFeeStatus === "expiring") {
      surfaceClass =
        "border-2 border-[#D97706] bg-[#FEF6E4] text-[#78350F] hover:bg-[#fcecc5]";
    } else {
      surfaceClass =
        "border border-teal-800 bg-teal-700 text-white hover:bg-teal-800";
    }
  }

  const selectionRing = isSelected
    ? "ring-4 ring-amber-500 ring-offset-2 ring-offset-white z-20 scale-[1.03] shadow-lg outline-2 outline-teal-900"
    : isRangeAnchor
    ? "ring-4 ring-[#B45309] ring-offset-2 ring-offset-white z-20"
    : isHighlighted
    ? "ring-2 ring-teal-700 ring-offset-1 ring-offset-white shadow-md z-10 -translate-y-[1px]"
    : "";

  const dimClass = isDimmed ? "opacity-25 saturate-50" : "opacity-100";

  const isDarkText =
    summary.isDisabled ||
    !(
      (viewMode === "all" && summary.occupancyState === "full") ||
      (viewMode !== "all" && !isShiftFree && viewFeeStatus === "occupied")
    );

  const ariaStatus = summary.isDisabled
    ? t.seatMap.statusBlocked
    : summary.occupancyState === "free"
    ? t.seatMap.legendFree
    : summary.occupancyState === "half"
    ? `${t.seatMap.legendHalf}, ${summary.freeShifts
        .map((sh) => getShiftLabel(settings, sh))
        .join(", ")} ${t.common.free}`
    : t.seatMap.legendFull;

  // --- Compact density cell (~36px-40px tap target) ---
  if (isCompact) {
    return (
      <button
        type="button"
        onClick={() => onTap(summary.blockId, summary.seatNumber)}
        aria-pressed={selectMode ? isSelected : undefined}
        aria-label={`${t.common.seat} ${summary.displayLabel}, ${ariaStatus}${
          effectiveSection ? `, ${effectiveSection}` : ""
        }`}
        style={inlineStyle}
        className={`relative flex min-h-[38px] min-w-[34px] flex-1 flex-col items-center justify-between gap-1 px-1 py-1 text-center transition active:scale-[0.96] sm:min-h-[42px] sm:min-w-[42px] ${
          cabinStyle
            ? "rounded-none border-0 border-r border-[#A8A29E] last:border-r-0"
            : "rounded-lg"
        } ${surfaceClass} ${selectionRing} ${dimClass}`}
      >
        <div className="flex w-full items-center justify-center">
          <span
            className={`text-[11px] font-bold leading-none tabular-nums ${
              summary.isDisabled ? "line-through" : ""
            }`}
          >
            {summary.displayLabel}
          </span>
          {summary.isDisabled && (
            <IconBan className="ml-0.5 h-2.5 w-2.5 shrink-0 text-[#57534E]" aria-hidden="true" />
          )}
        </div>
        {!summary.isDisabled &&
          viewFeeStatus &&
          (viewFeeStatus === "expired" || viewFeeStatus === "expiring") && (
            <span
              className={`pointer-events-none absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full ${
                viewFeeStatus === "expired" ? "bg-rose-500" : "bg-[#F59E0B]"
              } ${!isDarkText ? "ring-1 ring-white" : ""}`}
              aria-hidden="true"
            />
          )}
        {!summary.isDisabled && (
          <SeatShiftSegments
            shiftSlots={summary.shiftSlots}
            isFullDayHolder={summary.fullDayOccupant !== null}
            compact
            activeShift={activeShift}
          />
        )}
      </button>
    );
  }

  // --- Comfortable density cell ---
  const firstName = primaryOccupant?.name.split(" ")[0] ?? "";
  const isFullDark = !isDarkText;

  return (
    <button
      type="button"
      onClick={() => onTap(summary.blockId, summary.seatNumber)}
      aria-pressed={selectMode ? isSelected : undefined}
      aria-label={`${t.common.seat} ${summary.displayLabel}, ${ariaStatus}${
        primaryOccupant ? `, ${primaryOccupant.name}` : ""
      }${effectiveSection ? `, ${effectiveSection}` : ""}`}
      style={inlineStyle}
      className={`relative flex min-h-[70px] min-w-[60px] flex-col items-start justify-between gap-1 p-1.5 text-left transition active:scale-[0.97] sm:min-h-[76px] sm:min-w-[70px] sm:p-2 ${
        cabinStyle
          ? "rounded-none border-0 border-r-2 border-[#A8A29E] last:border-r-0"
          : "rounded-xl"
      } ${surfaceClass} ${selectionRing} ${dimClass}`}
    >
      <div className="flex w-full items-center justify-between gap-1">
        <span
          className={`truncate text-xs font-bold tabular-nums sm:text-[13px] ${
            summary.isDisabled ? "line-through" : ""
          }`}
        >
          {summary.displayLabel}
        </span>
        {summary.isDisabled ? (
          <IconBan className="h-3 w-3 shrink-0 text-[#57534E]" aria-hidden="true" />
        ) : showFullBadge ? (
          <span className="rounded bg-white/20 px-1 py-[1px] text-[9px] font-bold uppercase tracking-wide text-white">
            {t.seatMap.fullBadge}
          </span>
        ) : showHalfBadge ? (
          <span className="rounded bg-white/90 px-1 py-[1px] text-[9px] font-bold leading-none text-teal-800">
            {t.seatMap.halfBadge}
          </span>
        ) : viewFeeStatus && (viewFeeStatus === "expired" || viewFeeStatus === "expiring") ? (
          <FeeStatusIndicator status={viewFeeStatus} compact />
        ) : null}
      </div>

      {perSeatLabel && (
        <span
          className={`max-w-full truncate rounded px-1 py-[1px] text-[9px] font-bold leading-none ${
            isFullDark
              ? "bg-white/20 text-white"
              : "bg-white/90 text-teal-800"
          }`}
        >
          {perSeatLabel}
        </span>
      )}

      {summary.isDisabled ? (
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
          {t.seatMap.statusBlocked}
        </p>
      ) : viewMode === "all" ? (
        <div className="w-full space-y-1">
          {summary.occupancyState === "free" ? (
            <p className="text-[10px] font-semibold sm:text-[11px]">
              {t.seatMap.statusFree}
            </p>
          ) : summary.occupancyState === "half" ? (
            <div className="w-full">
              <p className="truncate text-[10px] font-semibold leading-tight sm:text-[11px]">
                {firstName}
              </p>
              <p className="truncate text-[9px] font-medium text-[#065F46]">
                {summary.freeShifts
                  .map((sh) => getShiftLabel(settings, sh)[0])
                  .join("/")}{" "}
                {t.common.free}
              </p>
            </div>
          ) : (
            <div className="w-full">
              <p className="truncate text-[10px] font-semibold leading-tight sm:text-[11px]">
                {summary.fullDayOccupant
                  ? firstName
                  : `${summary.allOccupants.length} ${t.seatMap.statusShared.toLowerCase()}`}
              </p>
              {viewFeeStatus &&
                (viewFeeStatus === "expired" || viewFeeStatus === "expiring") && (
                  <p className="truncate text-[9px] font-bold uppercase tracking-wide text-amber-200">
                    {viewFeeStatus === "expired"
                      ? t.seatMap.legendExpired
                      : t.seatMap.legendExpiring}
                  </p>
                )}
            </div>
          )}
          <SeatShiftSegments
            shiftSlots={summary.shiftSlots}
            isFullDayHolder={summary.fullDayOccupant !== null}
          />
        </div>
      ) : primaryOccupant && !isShiftFree ? (
        <div className="w-full space-y-1">
          <div className="w-full">
            <p className="truncate text-[10px] font-semibold leading-tight sm:text-[11px]">
              {firstName}
            </p>
            <p
              className={`truncate text-[9px] sm:text-[10px] ${
                isFullDark ? "text-white/80" : "opacity-80"
              }`}
            >
              {primaryOccupant.examTarget}
            </p>
          </div>
          <SeatShiftSegments
            shiftSlots={summary.shiftSlots}
            isFullDayHolder={summary.fullDayOccupant !== null}
            activeShift={activeShift}
          />
        </div>
      ) : (
        <div className="w-full space-y-1">
          <p className="text-[10px] font-semibold sm:text-[11px]">
            {t.seatMap.statusFree}
          </p>
          <SeatShiftSegments
            shiftSlots={summary.shiftSlots}
            isFullDayHolder={summary.fullDayOccupant !== null}
            activeShift={activeShift}
          />
        </div>
      )}
    </button>
  );
}

interface SeatMapRowRendererProps {
  row: SeatRow;
  block: Block;
  settings: LibrarySettings;
  viewMode: ShiftViewMode;
  density: SeatMapDensity;
  summaryByNumber: Map<number, SeatOccupancySummary>;
  matchingSeatIds: Set<string>;
  hasActiveFilter: boolean;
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
  viewMode,
  density,
  summaryByNumber,
  matchingSeatIds,
  hasActiveFilter,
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
  const isCompact = density === "compact";

  const renderCell = (num: number, cabinStyle = false) => {
    const summary = summaryByNumber.get(num);
    if (!summary) return null;
    const isMatch = matchingSeatIds.has(summary.seatId);
    return (
      <SeatCell
        key={summary.seatId}
        summary={summary}
        settings={settings}
        block={block}
        viewMode={viewMode}
        density={density}
        selectMode={selectMode}
        isSelected={isThisBlockSelected && selectedSet.has(num)}
        isRangeAnchor={isThisBlockSelected && rangeAnchorSeat === num}
        isDimmed={!selectMode && hasActiveFilter && !isMatch}
        isHighlighted={!selectMode && hasActiveFilter && isMatch}
        cabinStyle={cabinStyle}
        onTap={onTapSeat}
      />
    );
  };

  if (row.layoutType === "double") {
    return (
      <div
        className={`rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/60 ${
          isCompact ? "p-1.5 sm:p-2.5" : "p-2.5 sm:p-3"
        }`}
      >
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className={`${isCompact ? "w-full min-w-[340px] space-y-1.5" : "min-w-max space-y-2"}`}>
            {/* Side A (top, ascending left -> right) */}
            <div className={`flex items-center ${isCompact ? "gap-1" : "gap-1.5"}`}>
              {sideA.map((num) => renderCell(num))}
            </div>

            {/* Physical Table Strip */}
            <div
              className={`sticky left-0 flex w-full max-w-[calc(100vw-4.25rem)] flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-[#D6CFC2] bg-[#F4EFE6] sm:static sm:max-w-none ${
                isCompact ? "px-2 py-1" : "px-3 py-1.5"
              }`}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="whitespace-nowrap text-xs font-bold text-[#1C1917]">
                  {t.layout.tableRange(row.name, rangeText)}
                </span>
                {row.sectionLabel && (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-[#CCE3DF]">
                    {row.sectionLabel}
                  </span>
                )}
              </div>
              <span className="shrink-0 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
                {t.layout.typeDoubleShort} {sideA.length}+{sideB.length}
              </span>
            </div>

            {/* Side B (bottom, reversed right -> left so seats face across the table) */}
            <div className={`flex items-center ${isCompact ? "gap-1" : "gap-1.5"}`}>
              {sideB.map((num) => renderCell(num))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (row.layoutType === "cabin") {
    return (
      <div
        className={`rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/60 ${
          isCompact ? "p-1.5 sm:p-2.5" : "p-2.5 sm:p-3"
        }`}
      >
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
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
          <div
            className={`inline-flex overflow-hidden rounded-xl border-2 border-[#A8A29E] bg-white ${
              isCompact ? "w-full min-w-[340px]" : "min-w-max"
            }`}
          >
            {sideA.map((num) => renderCell(num, true))}
          </div>
        </div>
      </div>
    );
  }

  // single wall row
  return (
    <div
      className={`rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/60 ${
        isCompact ? "p-1.5 sm:p-2.5" : "p-2.5 sm:p-3"
      }`}
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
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
        <div
          className={`flex flex-col gap-1.5 ${
            isCompact ? "w-full min-w-[340px]" : "inline-flex min-w-max"
          }`}
        >
          <div className="h-1.5 w-full rounded-full bg-[#D6CFC2]" aria-hidden="true" />
          <div className={`flex items-center ${isCompact ? "gap-1" : "gap-1.5"}`}>
            {sideA.map((num) => renderCell(num))}
          </div>
        </div>
      </div>
    </div>
  );
}
