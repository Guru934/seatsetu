"use client";

import React, { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconBan,
  IconCheck,
  IconSparkle,
} from "@/components/Icons";
import { SeatSuggestion } from "@/lib/auto-assign";
import {
  formatRangeLabel,
  getExtraSeats,
  getRowSeatNumbers,
  getRowSides,
  hasStructuredLayout,
} from "@/lib/layout";
import {
  SeatPickerCellInfo,
  formatSeatContextLine,
  getSeatContextInfo,
  getSeatPickerCellInfo,
  getShortSectionBadge,
} from "@/lib/seat-picker";
import {
  getBlockSeatNumbers,
  getFreeSeatsByBlock,
  getShiftLabel,
  getShiftTimeRange,
  parseSeatId,
} from "@/lib/seat-utils";
import {
  formatSuggestionReason,
  formatSuggestionWarning,
} from "@/lib/suggestion-text";
import {
  Block,
  LibrarySettings,
  SeatRow,
  Shift,
  Student,
} from "@/lib/types";

interface VisualSeatPickerProps {
  settings: LibrarySettings;
  students: Student[];
  shift: Shift;
  value: string; // seatId
  onChange: (seatId: string) => void;
  suggestions: SeatSuggestion[];
  warnings?: { code: Parameters<typeof formatSuggestionWarning>[1]["code"]; detail?: string }[];
  excludeStudentId?: string;
  showSuggestionChip?: boolean;
  label?: string;
  hasConflict?: boolean;
}

export function VisualSeatPicker({
  settings,
  students,
  shift,
  value,
  onChange,
  suggestions,
  warnings = [],
  excludeStudentId,
  showSuggestionChip = true,
  label,
  hasConflict = false,
}: VisualSeatPickerProps) {
  const { t, lang } = useLanguage();
  const isHi = lang === "hinglish";

  const [sheetOpen, setSheetOpen] = useState(false);
  const [draftSeatId, setDraftSeatId] = useState<string>(value);
  const [activeBlockId, setActiveBlockId] = useState<string>(
    settings.blocks[0]?.id ?? ""
  );

  const topSuggestion = suggestions[0] ?? null;
  const topSuggestedSeatId = topSuggestion?.seatId ?? null;

  const freeByBlock = useMemo(
    () => getFreeSeatsByBlock(settings, students, shift, excludeStudentId),
    [settings, students, shift, excludeStudentId]
  );

  const totalFree = useMemo(
    () => freeByBlock.reduce((sum, g) => sum + g.seats.length, 0),
    [freeByBlock]
  );

  const shiftLabel = getShiftLabel(settings, shift);
  const shiftTime = getShiftTimeRange(settings, shift);

  function openSheet() {
    setDraftSeatId(value || topSuggestedSeatId || "");
    const parsed = parseSeatId(value || topSuggestedSeatId || "");
    if (parsed && settings.blocks.some((b) => b.id === parsed.blockId)) {
      setActiveBlockId(parsed.blockId);
    } else if (settings.blocks[0]) {
      setActiveBlockId(settings.blocks[0].id);
    }
    setSheetOpen(true);
  }

  function handleConfirmSeat() {
    if (draftSeatId) {
      onChange(draftSeatId);
    }
    setSheetOpen(false);
  }

  const selectedContext = useMemo(() => {
    const parsed = parseSeatId(value);
    if (!parsed) return null;
    return getSeatContextInfo(
      settings,
      students,
      parsed.blockId,
      parsed.seatNumber,
      shift,
      excludeStudentId
    );
  }, [value, settings, students, shift, excludeStudentId]);

  const draftContext = useMemo(() => {
    const parsed = parseSeatId(draftSeatId);
    if (!parsed) return null;
    return getSeatContextInfo(
      settings,
      students,
      parsed.blockId,
      parsed.seatNumber,
      shift,
      excludeStudentId
    );
  }, [draftSeatId, settings, students, shift, excludeStudentId]);

  const activeSuggestion = useMemo(
    () => suggestions.find((s) => s.seatId === value) ?? null,
    [suggestions, value]
  );

  const draftSuggestion = useMemo(
    () => suggestions.find((s) => s.seatId === draftSeatId) ?? null,
    [suggestions, draftSeatId]
  );

  const activeBlock: Block | undefined =
    settings.blocks.find((b) => b.id === activeBlockId) ?? settings.blocks[0];

  const isSelectedTopSuggested =
    Boolean(value) && value === topSuggestedSeatId;
  const isDraftTopSuggested =
    Boolean(draftSeatId) && draftSeatId === topSuggestedSeatId;

  const cellMap = useMemo(() => {
    const map = new Map<number, SeatPickerCellInfo>();
    if (!activeBlock) return map;
    const nums = getBlockSeatNumbers(activeBlock);
    for (const num of nums) {
      map.set(
        num,
        getSeatPickerCellInfo(
          activeBlock,
          num,
          settings,
          students,
          shift,
          topSuggestedSeatId,
          excludeStudentId
        )
      );
    }
    return map;
  }, [activeBlock, settings, students, shift, topSuggestedSeatId, excludeStudentId]);

  const renderSeatButton = (cell: SeatPickerCellInfo, cabinStyle = false) => {
    const isChosen = draftSeatId === cell.seatId;
    const shortSec = getShortSectionBadge(cell.sectionLabel);

    let bgClass = "";
    let inlineStyle: React.CSSProperties | undefined;

    if (cell.status === "disabled") {
      bgClass = "border-[#A8A29E] bg-[#EFECE7] text-[#78716C] cursor-not-allowed opacity-70";
      inlineStyle = {
        backgroundImage:
          "repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(87,83,78,0.14) 4px, rgba(87,83,78,0.14) 8px)",
      };
    } else if (cell.status === "booked") {
      bgClass =
        "border-[#CBD5E1] bg-[#E2E8F0] text-[#64748B] cursor-not-allowed opacity-75";
    } else if (cell.status === "half_free") {
      bgClass =
        "border-teal-600 text-[#065F46] hover:brightness-[0.97] active:scale-[0.96]";
      inlineStyle = {
        background:
          "linear-gradient(105deg, #CCFBF1 0%, #CCFBF1 46%, #EFFAF5 46%, #EFFAF5 100%)",
      };
    } else {
      bgClass =
        "border-dashed border-emerald-600 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100/75 active:scale-[0.96]";
    }

    const ringClass = isChosen
      ? "ring-[3px] ring-teal-700 ring-offset-1 ring-offset-white z-20 shadow-md"
      : cell.isSuggested
      ? "ring-[3px] ring-amber-500 ring-offset-1 ring-offset-white z-10 shadow-sm"
      : "";

    const firstOcc = cell.occupantFirstNames[0] ?? "";

    return (
      <button
        key={cell.seatId}
        type="button"
        disabled={!cell.selectable}
        onClick={() => cell.selectable && setDraftSeatId(cell.seatId)}
        aria-pressed={isChosen}
        aria-label={`Seat ${cell.displayLabel}, ${
          cell.status === "free"
            ? isHi
              ? "khaali"
              : "free"
            : cell.status === "half_free"
            ? isHi
              ? "half-booked, is shift me khaali"
              : "half-booked, free for this shift"
            : cell.status === "disabled"
            ? isHi
              ? "band"
              : "blocked"
            : isHi
            ? "bhari hui"
            : "booked"
        }${cell.sectionLabel ? `, ${cell.sectionLabel}` : ""}${
          cell.isSuggested ? `, ${isHi ? "suggested seat" : "suggested"}` : ""
        }`}
        style={inlineStyle}
        className={`relative flex min-h-[42px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border px-[1px] py-1 text-center transition sm:min-h-[46px] sm:min-w-[42px] sm:px-1 ${
          cabinStyle
            ? "rounded-none border-0 border-r border-[#A8A29E] last:border-r-0"
            : "rounded-md sm:rounded-lg"
        } ${bgClass} ${ringClass}`}
      >
        {cell.isSuggested && (
          <span
            className="absolute -top-2 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-500 px-1 py-[1px] text-[7px] font-bold uppercase leading-none tracking-wide text-white shadow-xs sm:px-1.5 sm:text-[8px]"
            aria-hidden="true"
          >
            {isHi ? "Best" : "Best"}
          </span>
        )}
        <div className="flex items-center justify-center gap-0.5">
          <span
            className={`text-[10px] font-bold leading-none tabular-nums sm:text-xs ${
              cell.status === "disabled" ? "line-through" : ""
            }`}
          >
            {cell.displayLabel}
          </span>
          {shortSec && (
            <span
              className={`hidden rounded px-[3px] py-[0.5px] text-[8px] font-bold leading-none sm:inline ${
                shortSec === "G"
                  ? "bg-rose-100 text-rose-800"
                  : "bg-sky-100 text-sky-800"
              }`}
            >
              {shortSec}
            </span>
          )}
        </div>
        {cell.status === "disabled" ? (
          <IconBan className="h-2.5 w-2.5 text-[#78716C]" aria-hidden="true" />
        ) : cell.status === "half_free" ? (
          <span className="max-w-full truncate text-[8px] font-semibold leading-none text-teal-800 sm:text-[9px]">
            <span className="sm:hidden">½</span>
            <span className="hidden sm:inline">
              ½ {firstOcc ? firstOcc.slice(0, 5) : ""}
            </span>
          </span>
        ) : cell.status === "booked" ? (
          <span className="max-w-full truncate text-[8px] font-medium leading-none text-[#64748B] sm:text-[9px]">
            <span className="sm:hidden">{isHi ? "Full" : "Full"}</span>
            <span className="hidden sm:inline">
              {firstOcc ? firstOcc.slice(0, 6) : isHi ? "Full" : "Full"}
            </span>
          </span>
        ) : (
          <span className="text-[8px] font-semibold leading-none text-emerald-700 sm:text-[9px]">
            {isHi ? "Free" : "Free"}
          </span>
        )}
      </button>
    );
  };

  const renderRow = (row: SeatRow, block: Block) => {
    const { sideA, sideB } = getRowSides(row);
    const allNums = getRowSeatNumbers(row);
    const rangeText = formatRangeLabel(block.seatPrefix, allNums);

    if (row.layoutType === "double") {
      const fitsMobile = sideA.length <= 10;
      return (
        <div
          key={row.id}
          className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/80 p-1.5 sm:p-2"
        >
          <div className={fitsMobile ? "pb-0.5 pt-2" : "-mx-1 overflow-x-auto px-1 pb-1 pt-2"}>
            <div className={fitsMobile ? "space-y-1.5" : "min-w-max space-y-1.5"}>
              {/* Side A (top) */}
              <div
                className={fitsMobile ? "grid gap-[3px] sm:gap-1.5" : "flex items-center gap-1.5"}
                style={
                  fitsMobile
                    ? { gridTemplateColumns: `repeat(${sideA.length}, minmax(0, 1fr))` }
                    : undefined
                }
              >
                {sideA.map((num) => {
                  const cell = cellMap.get(num);
                  return cell ? renderSeatButton(cell) : null;
                })}
              </div>

              {/* Facing Table Strip */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[#D6CFC2] bg-[#F4EFE6] px-2 py-1 sm:px-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-[#1C1917] sm:text-[11px]">
                    {t.layout.tableRange(row.name, rangeText)}
                  </span>
                  {row.sectionLabel && (
                    <span className="rounded-full bg-white px-1.5 py-[1px] text-[9px] font-semibold text-teal-800 ring-1 ring-[#CCE3DF] sm:px-2 sm:text-[10px]">
                      {row.sectionLabel}
                    </span>
                  )}
                </div>
                <span className="text-[9px] font-semibold uppercase tracking-wide text-[#57534E]">
                  {isHi ? "Aamne-saamne" : "Facing"} · {sideA.length}+{sideB.length}
                </span>
              </div>

              {/* Side B (bottom, reversed to face Side A) */}
              <div
                className={fitsMobile ? "grid gap-[3px] sm:gap-1.5" : "flex items-center gap-1.5"}
                style={
                  fitsMobile
                    ? { gridTemplateColumns: `repeat(${sideB.length}, minmax(0, 1fr))` }
                    : undefined
                }
              >
                {sideB.map((num) => {
                  const cell = cellMap.get(num);
                  return cell ? renderSeatButton(cell) : null;
                })}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (row.layoutType === "cabin") {
      return (
        <div
          key={row.id}
          className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/80 p-2"
        >
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#1C1917]">
                {t.layout.tableRange(row.name, rangeText)}
              </span>
              {row.sectionLabel && (
                <span className="rounded-full bg-white px-2 py-[1px] text-[10px] font-semibold text-teal-800 ring-1 ring-[#CCE3DF]">
                  {row.sectionLabel}
                </span>
              )}
            </div>
            <span className="text-[9px] font-semibold uppercase tracking-wide text-[#57534E]">
              {t.layout.typeCabinShort} · {sideA.length}
            </span>
          </div>
          <div className="-mx-1 overflow-x-auto px-1 pb-1 pt-2">
            <div className="inline-flex min-w-max overflow-hidden rounded-lg border-2 border-[#A8A29E] bg-white">
              {sideA.map((num) => {
                const cell = cellMap.get(num);
                return cell ? renderSeatButton(cell, true) : null;
              })}
            </div>
          </div>
        </div>
      );
    }

    // single wall row
    return (
      <div
        key={row.id}
        className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/80 p-2"
      >
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#1C1917]">
              {t.layout.tableRange(row.name, rangeText)}
            </span>
            {row.sectionLabel && (
              <span className="rounded-full bg-white px-2 py-[1px] text-[10px] font-semibold text-teal-800 ring-1 ring-[#CCE3DF]">
                {row.sectionLabel}
              </span>
            )}
          </div>
          <span className="text-[9px] font-semibold uppercase tracking-wide text-[#57534E]">
            {t.layout.wallLabel} · {sideA.length}
          </span>
        </div>
        <div className="-mx-1 overflow-x-auto px-1 pb-1 pt-2">
          <div className="inline-flex min-w-max flex-col gap-1.5">
            <div className="h-1.5 w-full rounded-full bg-[#D6CFC2]" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              {sideA.map((num) => {
                const cell = cellMap.get(num);
                return cell ? renderSeatButton(cell) : null;
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Header label + quick Suggested jump */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#44403C]">
          {label ?? t.students.freeSeatLabel(shiftLabel)}
        </label>
        {topSuggestion && !isSelectedTopSuggested && (
          <button
            type="button"
            onClick={() => onChange(topSuggestion.seatId)}
            className={`inline-flex items-center gap-1 text-[11px] font-medium hover:underline ${
              value ? "text-[#57534E]" : "font-semibold text-amber-700"
            }`}
          >
            <IconSparkle
              className={`h-3 w-3 ${value ? "text-amber-600/80" : ""}`}
            />
            {value
              ? isHi
                ? `Suggested tha: Seat ${topSuggestion.displayLabel}`
                : `Was suggested: Seat ${topSuggestion.displayLabel}`
              : `Suggested: Seat ${topSuggestion.displayLabel}`}
          </button>
        )}
      </div>

      {/* Compact trigger card inside forms */}
      <div
        className={`rounded-xl border bg-white p-2.5 transition ${
          hasConflict
            ? "border-rose-400 bg-[#FDF0F2]/30"
            : isSelectedTopSuggested
            ? "border-amber-400 ring-1 ring-amber-300/70"
            : value && selectedContext
            ? "border-teal-600/60 ring-1 ring-teal-200/70"
            : "border-[#D6CFC2]"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {selectedContext ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold text-[#1C1917] tabular-nums">
                    {t.common.seat} {selectedContext.displayLabel}
                  </span>
                  {selectedContext.sectionLabel && (
                    <span className="rounded-full bg-[#F4EFE6] px-2 py-[1px] text-[10px] font-semibold text-[#44403C]">
                      {selectedContext.sectionLabel}
                    </span>
                  )}
                  {isSelectedTopSuggested ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-[1px] text-[10px] font-semibold text-amber-800">
                      <IconSparkle className="h-2.5 w-2.5" />
                      {t.autoAssign.suggestedBadge}
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#EEF6F4] px-2 py-[1px] text-[10px] font-semibold text-[#115E59] ring-1 ring-[#CCE3DF]">
                      {isHi ? "Chuni seat" : "Selected"}
                    </span>
                  )}
                  {selectedContext.status === "half_free" && (
                    <span className="rounded-full bg-[#CCFBF1] px-2 py-[1px] text-[10px] font-semibold text-[#115E59]">
                      {isHi ? "Half-booked" : "Half-booked"}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-[#57534E]">
                  {formatSeatContextLine(selectedContext, settings, lang)}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#57534E]">
                {totalFree === 0
                  ? t.students.noFreeSeatOption
                  : isHi
                  ? "Abhi koi seat chuni nahi gayi"
                  : "No seat selected yet"}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={openSheet}
            disabled={totalFree === 0 && !value}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {value
              ? isHi
                ? "Seat badlein"
                : "Change seat"
              : isHi
              ? "Seat chunein"
              : "Pick seat"}
          </button>
        </div>
      </div>

      {/* Smart suggestion / selected seat reason card */}
      {showSuggestionChip && !hasConflict && value && selectedContext && (
        isSelectedTopSuggested &&
        activeSuggestion &&
        activeSuggestion.seatId === value &&
        activeSuggestion.reasons.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-[#78350F]">
            <IconSparkle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span className="font-semibold">
              {t.autoAssign.suggestedBadge}:
            </span>
            {activeSuggestion.reasons.map((r, i) => (
              <span
                key={i}
                className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-amber-900 ring-1 ring-amber-200/80"
              >
                {formatSuggestionReason(t, r)}
              </span>
            ))}
          </div>
        ) : !isSelectedTopSuggested ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4]/70 px-3 py-2 text-[11px] text-[#134E4A]">
            <span className="font-semibold">
              {isHi ? "Yeh aapki chuni seat hai" : "Your selected seat"}
              {activeSuggestion &&
              activeSuggestion.seatId === value &&
              activeSuggestion.reasons.length > 0
                ? ":"
                : ""}
            </span>
            {activeSuggestion &&
              activeSuggestion.seatId === value &&
              activeSuggestion.reasons.map((r, i) => (
                <span
                  key={i}
                  className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-[#115E59] ring-1 ring-[#CCE3DF]"
                >
                  {formatSuggestionReason(t, r)}
                </span>
              ))}
          </div>
        ) : null
      )}

      {/* Gender / section warnings */}
      {!hasConflict && warnings.length > 0 && (
        <div className="mt-2 space-y-1 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 py-2 text-[11px] font-medium text-[#92400E]">
          {warnings.map((w, i) => (
            <p key={i} className="flex items-start gap-1.5">
              <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
              <span>{formatSuggestionWarning(t, w)}</span>
            </p>
          ))}
        </div>
      )}

      {/* Visual Seat Picker Sheet Modal */}
      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        maxWidthClass="max-w-2xl"
        zIndexClass="z-[60]"
        backdropClassName="bg-[#1C1917]/70 backdrop-blur-[2px]"
        hideCloseButton
        title={isHi ? `Seat chunein · ${shiftLabel}` : `Pick seat · ${shiftLabel}`}
        subtitle={`${shiftTime} · ${totalFree} ${
          isHi ? "seat khaali" : "seats available"
        }`}
      >
        <div className="flex max-h-[76dvh] flex-col gap-3">
          <div className="shrink-0 space-y-2.5">
            {/* Compact color legend */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#44403C]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-dashed border-emerald-600 bg-[#EFFAF5]" />
                {isHi ? "Khaali" : "Free"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3 w-3 rounded border border-teal-600"
                  style={{
                    background:
                      "linear-gradient(105deg, #CCFBF1 0%, #CCFBF1 50%, #EFFAF5 50%, #EFFAF5 100%)",
                  }}
                />
                {isHi ? "Half (is shift free)" : "Half (shift free)"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-[#CBD5E1] bg-[#E2E8F0]" />
                {isHi ? "Bhari hui" : "Booked"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-amber-500 bg-amber-50 ring-2 ring-amber-400" />
                {isHi ? "Suggested" : "Suggested"}
              </span>
            </div>

            {/* Block tabs when multiple halls exist */}
            {settings.blocks.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {settings.blocks.map((block) => {
                  const count =
                    freeByBlock.find((g) => g.block.id === block.id)?.seats
                      .length ?? 0;
                  const active = activeBlock?.id === block.id;
                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => setActiveBlockId(block.id)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                        active
                          ? "border-teal-700 bg-teal-700 text-white"
                          : "border-[#E7E2D9] bg-white text-[#44403C] hover:bg-[#FAF7F2]"
                      }`}
                    >
                      <span>{block.name}</span>
                      <span
                        className={`rounded-full px-1.5 py-[0.5px] text-[10px] font-bold tabular-nums ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[#F4EFE6] text-[#1C1917]"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Visual seat grid (scrolls independently above the confirm bar) */}
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pb-2 pr-0.5">
            {activeBlock ? (
              hasStructuredLayout(activeBlock) ? (
                <>
                  {activeBlock.layout!.map((row) => renderRow(row, activeBlock))}
                  {getExtraSeats(activeBlock).length > 0 && (
                    <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/80 p-2">
                      <p className="mb-2 text-[11px] font-bold text-[#1C1917]">
                        {isHi ? "Extra / Corner seats" : "Extra / Corner seats"}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {getExtraSeats(activeBlock).map((ex) => {
                          const cell = cellMap.get(ex.seatNumber);
                          return cell ? (
                            <div key={cell.seatId} className="w-[52px]">
                              {renderSeatButton(cell)}
                            </div>
                          ) : null;
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-5 gap-2 pt-2 sm:grid-cols-8">
                  {getBlockSeatNumbers(activeBlock).map((num) => {
                    const cell = cellMap.get(num);
                    return cell ? renderSeatButton(cell) : null;
                  })}
                </div>
              )
            ) : (
              <p className="py-8 text-center text-sm text-[#57534E]">
                {t.students.noFreeSeatOption}
              </p>
            )}
          </div>

          {/* Selected seat info footer inside picker (pinned below grid, never overlaps) */}
          <div className="shrink-0 space-y-2.5 rounded-2xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
            {draftContext ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-[#1C1917]">
                    {formatSeatContextLine(draftContext, settings, lang)}
                  </span>
                </div>
                {isDraftTopSuggested &&
                draftSuggestion &&
                draftSuggestion.seatId === draftSeatId &&
                draftSuggestion.reasons.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-semibold text-amber-900">
                      {t.autoAssign.suggestedBadge}:
                    </span>
                    {draftSuggestion.reasons.slice(0, 3).map((r, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900"
                      >
                        <IconSparkle className="h-2.5 w-2.5 text-amber-600" />
                        {formatSuggestionReason(t, r)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-semibold text-[#115E59]">
                      {isHi ? "Yeh aapki chuni seat hai" : "Your selected seat"}
                      {draftSuggestion &&
                      draftSuggestion.seatId === draftSeatId &&
                      draftSuggestion.reasons.length > 0
                        ? ":"
                        : ""}
                    </span>
                    {draftSuggestion &&
                      draftSuggestion.seatId === draftSeatId &&
                      draftSuggestion.reasons.slice(0, 3).map((r, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-[#EEF6F4] px-2 py-0.5 text-[10px] font-medium text-[#115E59] ring-1 ring-[#CCE3DF]"
                        >
                          {formatSuggestionReason(t, r)}
                        </span>
                      ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-[#57534E]">
                {isHi
                  ? "Upar kisi khaali seat par tap karein."
                  : "Tap an available seat above to select it."}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="min-h-[42px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C] hover:bg-[#F4EFE6]"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={!draftSeatId}
                onClick={handleConfirmSeat}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
              >
                <IconCheck className="h-3.5 w-3.5" />
                {isHi ? "Yeh seat chunein" : "Use this seat"}
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
