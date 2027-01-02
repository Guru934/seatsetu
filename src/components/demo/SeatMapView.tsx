"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { HelpHint } from "@/components/HelpHint";
import { IconGrid, IconSparkle } from "@/components/Icons";
import { formatINR } from "@/lib/date";
import {
  applySectionLabelToSeats,
  getExtraSeats,
  getSeatsInRange,
  hasStructuredLayout,
} from "@/lib/layout";
import {
  SeatOccupancySummary,
  computeSeatFilterCounts,
  getPartialShiftConfigs,
  getSeatOccupancySummary,
  getWaitingSuggestionForShift,
  isSeatFreeForShift,
  matchesSeatFilter,
} from "@/lib/seat-occupancy";
import {
  getBlockSeatNumbers,
  getShiftLabel,
  getShiftTimeRange,
  getStudentsOnSeat,
} from "@/lib/seat-utils";
import {
  AppState,
  LibrarySettings,
  SeatFilter,
  SeatMapDensity,
  Shift,
  ShiftViewMode,
  Student,
  WaitingEntry,
} from "@/lib/types";
import { RangeActionBar } from "./RangeActionBar";
import { SeatDetailModal } from "./SeatDetailModal";
import { SeatCell, SeatMapRowRenderer } from "./SeatMapRowRenderer";
import { SeatLegendSwatch } from "./SeatShiftSegments";

const DENSITY_STORAGE_KEY = "seatsetu_map_density";

interface SeatMapViewProps {
  state: AppState;
  canAdmission?: boolean;
  canFees?: boolean;
  onAssignNewToSeat: (blockId: string, seatNumber: number, shift: Shift) => void;
  onAssignWaitingToSeat: (
    entry: WaitingEntry,
    blockId: string,
    seatNumber: number
  ) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onOpenFees?: (studentId: string) => void;
  onOpenSettings: () => void;
  onUpdateSettings: (next: LibrarySettings, toastMessage?: string) => void;
}

export function SeatMapView({
  state,
  canAdmission = true,
  canFees = true,
  onAssignNewToSeat,
  onAssignWaitingToSeat,
  onEditStudent,
  onDeleteStudent,
  onOpenFees,
  onOpenSettings,
  onUpdateSettings,
}: SeatMapViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students, waitingList } = state;
  const availableShifts = settings.shifts;
  const partialShifts = useMemo(
    () => getPartialShiftConfigs(settings),
    [settings]
  );

  // Default to "all" so owner sees Free / Half-booked / Full booked immediately
  const [viewMode, setViewMode] = useState<ShiftViewMode>("all");
  const effectiveViewMode: ShiftViewMode =
    viewMode === "all" || availableShifts.some((s) => s.id === viewMode)
      ? viewMode
      : "all";

  const [filter, setFilter] = useState<SeatFilter>("all");
  const [density, setDensity] = useState<SeatMapDensity>("comfortable");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DENSITY_STORAGE_KEY);
      if (saved === "compact" || saved === "comfortable") {
        setDensity(saved);
      } else if (window.innerWidth < 640) {
        setDensity("compact");
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function handleSetDensity(next: SeatMapDensity) {
    setDensity(next);
    try {
      window.localStorage.setItem(DENSITY_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  const [activeSeat, setActiveSeat] = useState<{
    blockId: string;
    seatNumber: number;
  } | null>(null);

  // Range select mode state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [rangeAnchorSeat, setRangeAnchorSeat] = useState<number | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<number[]>([]);
  const [rangeNotice, setRangeNotice] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

  const blockSections = useMemo(
    () =>
      settings.blocks.map((block) => {
        const summaries = getBlockSeatNumbers(block).map((seatNumber) =>
          getSeatOccupancySummary(block, seatNumber, settings, students)
        );
        const summaryByNumber = new Map<number, SeatOccupancySummary>(
          summaries.map((s) => [s.seatNumber, s])
        );
        return { block, summaries, summaryByNumber };
      }),
    [settings, students]
  );

  const allSummaries = useMemo(
    () => blockSections.flatMap((s) => s.summaries),
    [blockSections]
  );

  const filterCounts = useMemo(
    () => computeSeatFilterCounts(allSummaries, settings, effectiveViewMode),
    [allSummaries, settings, effectiveViewMode]
  );

  const effectiveFilter: SeatFilter =
    !canFees && filter === "due" ? "all" : filter;

  const matchingSeatIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of allSummaries) {
      if (matchesSeatFilter(s, effectiveFilter, effectiveViewMode)) {
        ids.add(s.seatId);
      }
    }
    return ids;
  }, [allSummaries, effectiveFilter, effectiveViewMode]);

  const hasActiveFilter = effectiveFilter !== "all";

  // Waiting list suggestion for banner (works in both "all" and single-shift views)
  const suggestedBannerData = useMemo(() => {
    if (effectiveViewMode === "all") {
      // Find first waiting student who has at least one matching open seat
      for (const entry of waitingList) {
        const targetSeat = allSummaries.find((s) =>
          isSeatFreeForShift(s, entry.preferredShift)
        );
        if (targetSeat) {
          const openCount = allSummaries.filter((s) =>
            isSeatFreeForShift(s, entry.preferredShift)
          ).length;
          return { entry, targetSeat, openCount, shift: entry.preferredShift };
        }
      }
      return null;
    }

    const entry = getWaitingSuggestionForShift(waitingList, effectiveViewMode);
    if (!entry) return null;
    const openSeats = allSummaries.filter((s) =>
      isSeatFreeForShift(s, effectiveViewMode)
    );
    if (openSeats.length === 0) return null;
    return {
      entry,
      targetSeat: openSeats[0],
      openCount: openSeats.length,
      shift: effectiveViewMode,
    };
  }, [allSummaries, effectiveViewMode, waitingList]);

  const activeSummary = useMemo(() => {
    if (!activeSeat) return null;
    const block = settings.blocks.find((b) => b.id === activeSeat.blockId);
    if (!block) return null;
    return getSeatOccupancySummary(block, activeSeat.seatNumber, settings, students);
  }, [activeSeat, settings, students]);

  const selectedBlock = selectedBlockId
    ? settings.blocks.find((b) => b.id === selectedBlockId) ?? null
    : null;

  function clearRangeSelection() {
    setSelectedBlockId(null);
    setRangeAnchorSeat(null);
    setSelectedSeats([]);
    setRangeNotice(null);
  }

  function exitSelectMode() {
    setSelectMode(false);
    clearRangeSelection();
  }

  function handleTapSeat(blockId: string, seatNumber: number) {
    if (!selectMode) {
      setActiveSeat({ blockId, seatNumber });
      return;
    }

    setRangeNotice(null);
    const block = settings.blocks.find((b) => b.id === blockId);
    if (!block) return;

    if (
      rangeAnchorSeat === null ||
      selectedBlockId !== blockId ||
      selectedSeats.length > 0
    ) {
      setSelectedBlockId(blockId);
      setRangeAnchorSeat(seatNumber);
      setSelectedSeats([]);
      return;
    }

    const range = getSeatsInRange(block, rangeAnchorSeat, seatNumber);
    setSelectedSeats(range);
  }

  function handleBulkDisable() {
    if (!selectedBlock || selectedSeats.length === 0) return;
    setRangeNotice(null);
    const freeToDisable: number[] = [];
    let skipped = 0;
    for (const num of selectedSeats) {
      const occupants = getStudentsOnSeat(students, selectedBlock.id, num);
      if (occupants.length > 0) {
        skipped++;
      } else {
        freeToDisable.push(num);
      }
    }
    if (freeToDisable.length === 0) {
      setRangeNotice(t.layout.errAllSelectedOccupied);
      return;
    }
    const nextDisabled = Array.from(
      new Set([...selectedBlock.disabledSeats, ...freeToDisable])
    ).sort((a, b) => a - b);

    onUpdateSettings(
      {
        ...settings,
        blocks: settings.blocks.map((b) =>
          b.id === selectedBlock.id ? { ...b, disabledSeats: nextDisabled } : b
        ),
      },
      t.layout.toastBulkDisabled(freeToDisable.length, skipped)
    );
    clearRangeSelection();
  }

  function handleBulkEnable() {
    if (!selectedBlock || selectedSeats.length === 0) return;
    const toEnable = new Set(selectedSeats);
    const nextDisabled = selectedBlock.disabledSeats.filter((n) => !toEnable.has(n));
    onUpdateSettings(
      {
        ...settings,
        blocks: settings.blocks.map((b) =>
          b.id === selectedBlock.id ? { ...b, disabledSeats: nextDisabled } : b
        ),
      },
      t.layout.toastBulkEnabled(selectedSeats.length)
    );
    clearRangeSelection();
  }

  function handleBulkApplyLabel(label: string) {
    if (!selectedBlock || selectedSeats.length === 0) return;
    const nextSections = applySectionLabelToSeats(
      selectedBlock.seatSections,
      selectedSeats,
      label
    );
    onUpdateSettings(
      {
        ...settings,
        blocks: settings.blocks.map((b) =>
          b.id === selectedBlock.id ? { ...b, seatSections: nextSections } : b
        ),
      },
      t.layout.toastBulkLabelSet(selectedSeats.length, label.trim())
    );
    clearRangeSelection();
  }

  const filterChips: { id: SeatFilter; label: string; count: number }[] = [
    { id: "all", label: t.seatMap.filterAll, count: filterCounts.total },
    { id: "free", label: t.seatMap.filterFullyFree, count: filterCounts.completelyFree },
    { id: "any_free", label: t.seatMap.filterAnyFree, count: filterCounts.anyFree },
    { id: "half", label: t.seatMap.filterHalf, count: filterCounts.half },
    ...partialShifts.map((sh) => ({
      id: `free_shift:${sh.id}` as SeatFilter,
      label: t.seatMap.filterFreeShift(sh.name),
      count: filterCounts.freeByShift[sh.id] ?? 0,
    })),
    { id: "full", label: t.seatMap.filterFull, count: filterCounts.full },
    ...(canFees
      ? [{ id: "due" as SeatFilter, label: t.seatMap.filterDue, count: filterCounts.due }]
      : []),
  ];

  const isCompact = density === "compact";

  return (
    <div className="space-y-4">
      {/* First-time help hint for half-booked seats */}
      <HelpHint
        hintKey="seatmap_half_booked"
        title={lang === "hinglish" ? "Half-booked ka matlab" : "What Half-booked means"}
        text={
          lang === "hinglish"
            ? "Ek shift (jaise Morning) booked hai aur dusri shift (Evening) khali hai — is seat par dusre student ko bitha sakte hain."
            : "One shift (e.g. Morning) is booked while the other shift (Evening) is still free — you can assign a second student to this seat."
        }
      />

      {/* Header + Shift Tabs + Density + Select Mode */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.seatMap.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">{t.seatMap.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Shift view selector with All shifts first */}
          <div className="inline-flex w-fit max-w-full overflow-x-auto rounded-xl border border-[#E7E2D9] bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition sm:text-sm ${
                effectiveViewMode === "all"
                  ? "bg-teal-700 text-white"
                  : "text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
              }`}
            >
              {t.seatMap.allShiftsTab}
            </button>
            {availableShifts.map((sh) => {
              const active = effectiveViewMode === sh.id;
              return (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => setViewMode(sh.id)}
                  className={`min-h-[36px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                    active
                      ? "bg-teal-700 text-white"
                      : "text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                  }`}
                >
                  {sh.name}
                </button>
              );
            })}
          </div>

          {/* Density toggle */}
          <div
            className="inline-flex rounded-xl border border-[#D6CFC2] bg-white p-1"
            role="group"
            aria-label={t.seatMap.densityLabel}
          >
            <button
              type="button"
              onClick={() => handleSetDensity("comfortable")}
              aria-pressed={!isCompact}
              className={`min-h-[36px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition ${
                !isCompact
                  ? "bg-[#1C1917] text-white shadow-xs"
                  : "text-[#292524] hover:bg-[#F4EFE6] hover:text-[#1C1917]"
              }`}
            >
              {t.seatMap.densityComfortable}
            </button>
            <button
              type="button"
              onClick={() => handleSetDensity("compact")}
              aria-pressed={isCompact}
              className={`min-h-[36px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition ${
                isCompact
                  ? "bg-[#1C1917] text-white shadow-xs"
                  : "text-[#292524] hover:bg-[#F4EFE6] hover:text-[#1C1917]"
              }`}
            >
              {t.seatMap.densityCompact}
            </button>
          </div>

          {!selectMode && (
            <button
              type="button"
              onClick={() => setSelectMode(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2] sm:text-sm"
            >
              <IconGrid className="h-4 w-4" />
              {t.layout.selectModeBtn}
            </button>
          )}
        </div>
      </div>

      {/* Filter Chips (single-line horizontal scroll on mobile so Hall A shows sooner) */}
      {!selectMode && (
        <div className="-mx-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {filterChips.map((chip) => {
            const active = effectiveFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(active && chip.id !== "all" ? "all" : chip.id)}
                aria-pressed={active}
                className={`inline-flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold transition sm:min-h-[34px] sm:px-3 ${
                  active
                    ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                    : "border-[#E7E2D9] bg-white text-[#44403C] hover:border-[#D6CFC2] hover:bg-[#FAF7F2]"
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`rounded-full px-1.5 py-[1px] text-[10px] font-bold tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[#F4EFE6] text-[#1C1917]"
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="min-h-[34px] rounded-full px-2.5 text-xs font-semibold text-teal-800 underline-offset-2 hover:underline"
            >
              {t.seatMap.clearFilter}
            </button>
          )}
        </div>
      )}

      {/* Range Select Action Bar */}
      {selectMode && (
        <div className="space-y-2">
          <RangeActionBar
            seatPrefix={selectedBlock?.seatPrefix ?? ""}
            rangeAnchorSeat={rangeAnchorSeat}
            selectedSeats={selectedSeats}
            onDisableSelected={handleBulkDisable}
            onEnableSelected={handleBulkEnable}
            onApplyLabel={handleBulkApplyLabel}
            onClearSelection={clearRangeSelection}
            onExit={exitSelectMode}
          />
          {rangeNotice && (
            <p className="rounded-xl border border-rose-200 bg-[#FDF0F2] px-3 py-2 text-xs font-semibold text-[#881337]">
              {rangeNotice}
            </p>
          )}
        </div>
      )}

      {/* Compact Legend */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto rounded-xl border border-[#E7E2D9] bg-white px-3 py-2 sm:flex-wrap sm:rounded-2xl sm:px-4 sm:py-2.5">
        <div className="flex flex-nowrap items-center gap-x-3 text-[11px] font-semibold text-[#44403C] sm:flex-wrap sm:gap-x-4 sm:gap-y-1.5 sm:text-xs">
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
            <SeatLegendSwatch kind="free" />
            {t.seatMap.legendFree} (
            {effectiveViewMode === "all"
              ? filterCounts.completelyFree
              : allSummaries.filter((s) =>
                  isSeatFreeForShift(s, effectiveViewMode)
                ).length}
            )
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
            <SeatLegendSwatch kind="half" />
            {t.seatMap.legendHalf} ({filterCounts.half})
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
            <SeatLegendSwatch kind="full" />
            {t.seatMap.legendFull} ({filterCounts.full})
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
            <SeatLegendSwatch kind="expiring" />
            {t.seatMap.legendExpiring}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
            <SeatLegendSwatch kind="expired" />
            {t.seatMap.legendExpired}
          </span>
          {filterCounts.disabled > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[#57534E]">
              <SeatLegendSwatch kind="disabled" />
              {t.seatMap.legendBlocked} ({filterCounts.disabled})
            </span>
          )}
        </div>
        <span className="hidden shrink-0 text-[11px] font-medium text-[#57534E] sm:inline">
          {effectiveViewMode === "all"
            ? partialShifts
                .map((s) => `${s.name[0]}: ${s.name}`)
                .join(" · ")
            : `${getShiftLabel(settings, effectiveViewMode)}: ${getShiftTimeRange(
                settings,
                effectiveViewMode
              )}`}
        </span>
      </div>

      {/* Block-wise Seat Maps */}
      <div className="space-y-4">
        {blockSections.map(({ block, summaries, summaryByNumber }) => {
          const disabledInBlock = summaries.filter((s) => s.isDisabled).length;
          const completelyFreeInBlock = summaries.filter(
            (s) => s.occupancyState === "free"
          ).length;
          const halfInBlock = summaries.filter(
            (s) => s.occupancyState === "half"
          ).length;
          const freeForViewInBlock =
            effectiveViewMode === "all"
              ? summaries.filter((s) => s.isAnyShiftFree).length
              : summaries.filter((s) => isSeatFreeForShift(s, effectiveViewMode))
                  .length;
          const structured = hasStructuredLayout(block);
          const cols = Math.max(1, block.seatsPerRow);

          return (
            <section
              key={block.id}
              className="rounded-2xl border border-[#E7E2D9] bg-white p-3 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2D9] pb-2.5">
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1917] sm:text-base">
                    {block.name}
                  </h2>
                  {structured && !isCompact && (
                    <p className="text-[11px] text-[#57534E] sm:hidden">
                      {t.layout.tableScrollHint}
                    </p>
                  )}
                </div>
                <p className="text-xs text-[#57534E]">
                  {structured
                    ? t.layout.rowsSummary(block.layout!.length, summaries.length)
                    : `${block.seatCount} ${t.common.seats}`}{" "}
                  ·{" "}
                  {effectiveViewMode === "all" ? (
                    <>
                      <span className="font-semibold text-[#065F46]">
                        {t.seatMap.filterFullyFree} {completelyFreeInBlock}
                      </span>
                      {halfInBlock > 0 ? (
                        <>
                          {" · "}
                          <span className="font-semibold text-[#115E59]">
                            {t.seatMap.filterHalf} {halfInBlock}
                          </span>
                        </>
                      ) : null}
                    </>
                  ) : (
                    <span className="font-semibold text-[#065F46]">
                      {freeForViewInBlock} {t.common.free} (
                      {getShiftLabel(settings, effectiveViewMode)})
                    </span>
                  )}
                  {disabledInBlock > 0
                    ? ` · ${disabledInBlock} ${t.common.blocked}`
                    : ""}
                </p>
              </div>

              {structured ? (
                <div className={isCompact ? "space-y-3" : "space-y-4"}>
                  {block.layout!.map((row) => (
                    <SeatMapRowRenderer
                      key={row.id}
                      row={row}
                      block={block}
                      settings={settings}
                      viewMode={effectiveViewMode}
                      density={density}
                      summaryByNumber={summaryByNumber}
                      matchingSeatIds={matchingSeatIds}
                      hasActiveFilter={hasActiveFilter}
                      selectMode={selectMode}
                      selectedBlockId={selectedBlockId}
                      selectedSet={selectedSet}
                      rangeAnchorSeat={rangeAnchorSeat}
                      onTapSeat={handleTapSeat}
                    />
                  ))}
                </div>
              ) : (
                <div className="-mx-1 overflow-x-auto px-1 pb-1">
                  <div
                    className={`grid ${isCompact ? "gap-1.5" : "gap-2 sm:gap-2.5"}`}
                    style={{
                      gridTemplateColumns: isCompact
                        ? `repeat(${cols}, minmax(36px, 1fr))`
                        : `repeat(${cols}, minmax(66px, 1fr))`,
                    }}
                  >
                    {summaries
                      .filter(
                        (s) =>
                          !getExtraSeats(block).some(
                            (ex) => ex.seatNumber === s.seatNumber
                          )
                      )
                      .map((summary) => {
                        const isMatch = matchingSeatIds.has(summary.seatId);
                        return (
                          <SeatCell
                            key={summary.seatId}
                            summary={summary}
                            settings={settings}
                            block={block}
                            viewMode={effectiveViewMode}
                            density={density}
                            selectMode={selectMode}
                            isSelected={
                              selectedBlockId === block.id &&
                              selectedSet.has(summary.seatNumber)
                            }
                            isRangeAnchor={
                              selectedBlockId === block.id &&
                              rangeAnchorSeat === summary.seatNumber
                            }
                            isDimmed={
                              !selectMode && hasActiveFilter && !isMatch
                            }
                            isHighlighted={
                              !selectMode && hasActiveFilter && isMatch
                            }
                            onTap={handleTapSeat}
                          />
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Dedicated Extra / Corner / Wall Seats Group */}
              {getExtraSeats(block).length > 0 && (
                <div className="mt-4 rounded-xl border border-dashed border-[#D6CFC2] bg-[#FAF7F2]/70 p-2.5 sm:p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#1C1917]">
                        {t.extraSeats.groupHeading}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#57534E] ring-1 ring-[#E7E2D9]">
                        {t.extraSeats.groupSub}
                      </span>
                    </div>
                    <span className="text-[10px] font-medium uppercase tracking-wide text-[#57534E]">
                      {getExtraSeats(block).length} {t.common.seats}
                    </span>
                  </div>
                  <div className={`flex flex-wrap ${isCompact ? "gap-1.5" : "gap-2"}`}>
                    {getExtraSeats(block).map((extra) => {
                      const summary = summaryByNumber.get(extra.seatNumber);
                      if (!summary) return null;
                      const isMatch = matchingSeatIds.has(summary.seatId);
                      return (
                        <div key={summary.seatId} className="flex flex-col items-center gap-1">
                          <SeatCell
                            summary={summary}
                            settings={settings}
                            block={block}
                            viewMode={effectiveViewMode}
                            density={density}
                            selectMode={selectMode}
                            isSelected={
                              selectedBlockId === block.id &&
                              selectedSet.has(summary.seatNumber)
                            }
                            isRangeAnchor={
                              selectedBlockId === block.id &&
                              rangeAnchorSeat === summary.seatNumber
                            }
                            isDimmed={!selectMode && hasActiveFilter && !isMatch}
                            isHighlighted={!selectMode && hasActiveFilter && isMatch}
                            onTap={handleTapSeat}
                          />
                          {(extra.label || extra.sectionLabel) && (
                            <span className="max-w-[74px] truncate text-[9px] font-medium text-[#57534E]">
                              {[extra.label, extra.sectionLabel]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Seat Detail Modal (all shifts together) */}
      <SeatDetailModal
        summary={activeSummary}
        settings={settings}
        waitingList={waitingList}
        canAdmission={canAdmission}
        canFees={canFees}
        onClose={() => setActiveSeat(null)}
        onAssignNewToSeat={onAssignNewToSeat}
        onAssignWaitingToSeat={onAssignWaitingToSeat}
        onEditStudent={onEditStudent}
        onDeleteStudent={onDeleteStudent}
        onOpenFees={onOpenFees}
        onOpenSettings={onOpenSettings}
      />
    </div>
  );
}
