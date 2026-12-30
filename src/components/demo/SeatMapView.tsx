"use client";

import React, { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconBan,
  IconEdit,
  IconGrid,
  IconPlus,
  IconSparkle,
  IconTrash,
  IconWhatsApp,
} from "@/components/Icons";
import { formatDateShort, formatDueBadge, formatINR } from "@/lib/date";
import {
  applySectionLabelToSeats,
  getSeatsInRange,
  hasStructuredLayout,
} from "@/lib/layout";
import {
  SeatSlotInfo,
  getBlockSeatNumbers,
  getSeatSlotInfo,
  getShiftLabel,
  getShiftTimeRange,
  getStudentsOnSeat,
  getSuggestedWaitingForShift,
  getWhatsAppReminderUrl,
} from "@/lib/seat-utils";
import {
  AppState,
  LibrarySettings,
  Shift,
  Student,
  WaitingEntry,
} from "@/lib/types";
import { RangeActionBar } from "./RangeActionBar";
import {
  SeatCell,
  SeatMapRowRenderer,
  SeatStatusIndicator,
} from "./SeatMapRowRenderer";

interface SeatMapViewProps {
  state: AppState;
  onAssignNewToSeat: (blockId: string, seatNumber: number, shift: Shift) => void;
  onAssignWaitingToSeat: (
    entry: WaitingEntry,
    blockId: string,
    seatNumber: number
  ) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onMarkPaid: (student: Student) => void;
  onOpenSettings: () => void;
  onUpdateSettings: (next: LibrarySettings, toastMessage?: string) => void;
}

export function SeatMapView({
  state,
  onAssignNewToSeat,
  onAssignWaitingToSeat,
  onEditStudent,
  onDeleteStudent,
  onMarkPaid,
  onOpenSettings,
  onUpdateSettings,
}: SeatMapViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students, waitingList } = state;
  const availableShifts = settings.shifts;
  const [selectedShift, setSelectedShift] = useState<Shift>(
    availableShifts[0]?.id ?? "morning"
  );
  const effectiveShift: Shift = availableShifts.some((s) => s.id === selectedShift)
    ? selectedShift
    : availableShifts[0]?.id ?? "morning";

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
        const slots = getBlockSeatNumbers(block).map((seatNumber) =>
          getSeatSlotInfo(block, seatNumber, effectiveShift, students)
        );
        const slotByNumber = new Map<number, SeatSlotInfo>(
          slots.map((s) => [s.seatNumber, s])
        );
        return { block, slots, slotByNumber };
      }),
    [settings.blocks, effectiveShift, students]
  );

  const allSlots = blockSections.flatMap((s) => s.slots);
  const counts = allSlots.reduce(
    (acc, slot) => {
      acc[slot.status]++;
      return acc;
    },
    { free: 0, occupied: 0, expiring: 0, expired: 0, disabled: 0 }
  );

  const suggestedForShift = getSuggestedWaitingForShift(
    waitingList,
    effectiveShift
  );
  const activeBlock = activeSeat
    ? settings.blocks.find((b) => b.id === activeSeat.blockId) ?? null
    : null;
  const activeSlot =
    activeBlock && activeSeat
      ? getSeatSlotInfo(activeBlock, activeSeat.seatNumber, effectiveShift, students)
      : null;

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

    // First tap or tapping in a different block starts a new range
    if (rangeAnchorSeat === null || selectedBlockId !== blockId || selectedSeats.length > 0) {
      setSelectedBlockId(blockId);
      setRangeAnchorSeat(seatNumber);
      setSelectedSeats([]);
      return;
    }

    // Second tap completes the range in numbering order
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

  return (
    <div className="space-y-5">
      {/* Header + Shift Selector + Select Mode toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.seatMap.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">{t.seatMap.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex w-fit max-w-full overflow-x-auto rounded-xl border border-[#E7E2D9] bg-white p-1">
            {availableShifts.map((sh) => {
              const active = effectiveShift === sh.id;
              return (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => setSelectedShift(sh.id)}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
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

          <button
            type="button"
            onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition sm:text-sm ${
              selectMode
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-[#D6CFC2] bg-white text-[#1C1917] hover:bg-[#FAF7F2]"
            }`}
          >
            <IconGrid className="h-4 w-4" />
            {selectMode ? t.layout.exitSelectMode : t.layout.selectModeBtn}
          </button>
        </div>
      </div>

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

      {/* Legend & Quick Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E2D9] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#44403C]">
          <span className="inline-flex items-center gap-1.5">
            <SeatStatusIndicator status="free" />
            {t.seatMap.legendFree} ({counts.free})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <SeatStatusIndicator status="occupied" />
            {t.seatMap.legendOccupied} ({counts.occupied})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <SeatStatusIndicator status="expiring" />
            {t.seatMap.legendExpiring} ({counts.expiring})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <SeatStatusIndicator status="expired" />
            {t.seatMap.legendExpired} ({counts.expired})
          </span>
          {counts.disabled > 0 && (
            <span className="inline-flex items-center gap-1.5 text-[#57534E]">
              <SeatStatusIndicator status="disabled" />
              {t.seatMap.legendBlocked} ({counts.disabled})
            </span>
          )}
        </div>
        <span className="text-xs font-medium text-[#57534E]">
          {getShiftLabel(settings, effectiveShift)}:{" "}
          {getShiftTimeRange(settings, effectiveShift)}
        </span>
      </div>

      {/* Suggested Waiting Student Banner */}
      {!selectMode && counts.free > 0 && suggestedForShift && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
              <IconSparkle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#134E4A]">
                {t.seatMap.suggestedBanner(counts.free, suggestedForShift.name)}
              </p>
              <p className="text-xs text-[#115E59]">
                {getShiftLabel(settings, suggestedForShift.preferredShift)} ·{" "}
                {suggestedForShift.examTarget} · {t.seatMap.budgetPrefix}{" "}
                {formatINR(suggestedForShift.budgetFee)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const firstFree = allSlots.find((s) => s.isAvailableForShift);
              if (firstFree) {
                onAssignWaitingToSeat(
                  suggestedForShift,
                  firstFree.blockId,
                  firstFree.seatNumber
                );
              }
            }}
            className="min-h-[40px] shrink-0 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            {t.seatMap.assignFreeSeat}
          </button>
        </div>
      )}

      {/* Block-wise Seat Maps (Structured rows/tables OR legacy flat grid fallback) */}
      <div className="space-y-4">
        {blockSections.map(({ block, slots, slotByNumber }) => {
          const disabledInBlock = slots.filter((s) => s.isDisabled).length;
          const freeInBlock = slots.filter((s) => s.isAvailableForShift).length;
          const structured = hasStructuredLayout(block);
          const cols = Math.max(1, block.seatsPerRow);

          return (
            <section
              key={block.id}
              className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2D9] pb-2.5">
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1917] sm:text-base">
                    {block.name}
                  </h2>
                  {structured && (
                    <p className="text-[11px] text-[#57534E] sm:hidden">
                      {t.layout.tableScrollHint}
                    </p>
                  )}
                </div>
                <p className="text-xs text-[#57534E]">
                  {structured
                    ? t.layout.rowsSummary(block.layout!.length, slots.length)
                    : `${block.seatCount} ${t.common.seats}`}{" "}
                  ·{" "}
                  <span className="font-semibold text-[#065F46]">
                    {freeInBlock} {t.common.free}
                  </span>
                  {disabledInBlock > 0
                    ? ` · ${disabledInBlock} ${t.common.blocked}`
                    : ""}
                </p>
              </div>

              {structured ? (
                <div className="space-y-4">
                  {block.layout!.map((row) => (
                    <SeatMapRowRenderer
                      key={row.id}
                      row={row}
                      block={block}
                      settings={settings}
                      effectiveShift={effectiveShift}
                      slotByNumber={slotByNumber}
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
                    className="grid gap-2 sm:gap-2.5"
                    style={{
                      gridTemplateColumns: `repeat(${cols}, minmax(66px, 1fr))`,
                    }}
                  >
                    {slots.map((slot) => (
                      <SeatCell
                        key={slot.seatId}
                        slot={slot}
                        settings={settings}
                        block={block}
                        effectiveShift={effectiveShift}
                        selectMode={selectMode}
                        isSelected={
                          selectedBlockId === block.id &&
                          selectedSet.has(slot.seatNumber)
                        }
                        isRangeAnchor={
                          selectedBlockId === block.id &&
                          rangeAnchorSeat === slot.seatNumber
                        }
                        onTap={handleTapSeat}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Seat Inspector Modal */}
      <Modal
        open={activeSlot !== null}
        onClose={() => setActiveSeat(null)}
        title={
          activeSlot
            ? `${t.common.seat} ${activeSlot.displayLabel} (${activeSlot.blockName})`
            : ""
        }
        subtitle={`${getShiftLabel(settings, effectiveShift)} (${getShiftTimeRange(settings, effectiveShift)})`}
      >
        {activeSlot && (
          <div className="space-y-4">
            {activeSlot.isDisabled ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#D6CFC2] bg-[#FAF7F2] p-4 text-center">
                  <IconBan className="mx-auto h-7 w-7 text-[#57534E]" />
                  <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                    {t.seatMap.seatBlockedTitle}
                  </p>
                  <p className="mt-1 text-xs text-[#57534E]">
                    {t.seatMap.seatBlockedDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSeat(null);
                    onOpenSettings();
                  }}
                  className="min-h-[44px] w-full rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  {t.seatMap.openSettingsToEnable}
                </button>
              </div>
            ) : activeSlot.occupant ? (
              <>
                <div className="rounded-2xl border border-[#E7E2D9] bg-[#FAF7F2] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-base font-semibold text-[#1C1917]">
                        {activeSlot.occupant.name}
                      </h4>
                      <p className="text-xs text-[#57534E]">
                        +91 {activeSlot.occupant.phone} ·{" "}
                        {activeSlot.occupant.examTarget}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        activeSlot.status === "expired"
                          ? "bg-[#FDF0F2] text-[#881337]"
                          : activeSlot.status === "expiring"
                          ? "bg-[#FEF6E4] text-[#92400E]"
                          : "bg-[#EEF6F4] text-[#115E59]"
                      }`}
                    >
                      {formatDueBadge(activeSlot.occupant.feeDueDate, lang)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-[#E7E2D9] bg-white p-2.5">
                      <p className="text-[#57534E]">{t.seatMap.fieldShift}</p>
                      <p className="mt-0.5 font-semibold text-[#1C1917]">
                        {getShiftLabel(settings, activeSlot.occupant.shift)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E2D9] bg-white p-2.5">
                      <p className="text-[#57534E]">{t.seatMap.fieldMonthlyFee}</p>
                      <p className="mt-0.5 font-semibold text-[#1C1917]">
                        {formatINR(activeSlot.occupant.monthlyFee)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E2D9] bg-white p-2.5">
                      <p className="text-[#57534E]">{t.seatMap.fieldJoinDate}</p>
                      <p className="mt-0.5 font-semibold text-[#1C1917]">
                        {formatDateShort(activeSlot.occupant.joinDate)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E7E2D9] bg-white p-2.5">
                      <p className="text-[#57534E]">{t.seatMap.fieldDueDate}</p>
                      <p className="mt-0.5 font-semibold text-[#1C1917]">
                        {formatDateShort(activeSlot.occupant.feeDueDate)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSlot.occupant) onMarkPaid(activeSlot.occupant);
                      setActiveSeat(null);
                    }}
                    className="min-h-[44px] rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
                  >
                    {t.seatMap.markPaidBtn}
                  </button>
                  <a
                    href={getWhatsAppReminderUrl(activeSlot.occupant, settings)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-[#EFFAF5] px-4 text-sm font-semibold text-[#065F46] transition hover:bg-emerald-100"
                  >
                    <IconWhatsApp className="h-4 w-4" />
                    {t.seatMap.whatsappRemind}
                  </a>
                </div>

                <div className="flex items-center justify-between border-t border-[#E7E2D9] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      const st = activeSlot.occupant;
                      setActiveSeat(null);
                      if (st) onEditStudent(st);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#44403C] hover:text-teal-800"
                  >
                    <IconEdit className="h-3.5 w-3.5" />
                    {t.seatMap.editStudent}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const st = activeSlot.occupant;
                      setActiveSeat(null);
                      if (st) onDeleteStudent(st);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800"
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                    {t.seatMap.vacateRemove}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-2xl border border-dashed border-emerald-500 bg-[#EFFAF5] p-4 text-center">
                  <p className="text-sm font-semibold text-[#065F46]">
                    {t.seatMap.freeShiftBanner(
                      activeSlot.displayLabel,
                      getShiftLabel(settings, effectiveShift)
                    )}
                  </p>
                  {activeSlot.allOccupants.length > 0 && (
                    <p className="mt-1 text-xs text-[#047857]">
                      {t.seatMap.otherShiftNote(
                        activeSlot.allOccupants
                          .map(
                            (s) =>
                              `${s.name} (${getShiftLabel(settings, s.shift)})`
                          )
                          .join(", ")
                      )}
                    </p>
                  )}
                </div>

                {suggestedForShift && (
                  <div className="rounded-2xl border border-[#F3DFB6] bg-[#FEF6E4] p-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#92400E]">
                      <IconSparkle className="h-3.5 w-3.5" />
                      {t.seatMap.suggestedFromWait}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1C1917]">
                          {suggestedForShift.name}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          {suggestedForShift.examTarget} ·{" "}
                          {getShiftLabel(
                            settings,
                            suggestedForShift.preferredShift
                          )}{" "}
                          · {formatINR(suggestedForShift.budgetFee)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const { blockId, seatNumber } = activeSlot;
                          setActiveSeat(null);
                          onAssignWaitingToSeat(
                            suggestedForShift,
                            blockId,
                            seatNumber
                          );
                        }}
                        className="min-h-[38px] shrink-0 rounded-xl bg-[#B45309] px-3.5 text-xs font-semibold text-white transition hover:bg-[#92400E]"
                      >
                        {t.seatMap.assignNow}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const { blockId, seatNumber } = activeSlot;
                    setActiveSeat(null);
                    onAssignNewToSeat(blockId, seatNumber, effectiveShift);
                  }}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  <IconPlus className="h-4 w-4" />
                  {t.seatMap.assignNewStudent(activeSlot.displayLabel)}
                </button>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
