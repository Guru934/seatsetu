"use client";

import React, { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconBan,
  IconEdit,
  IconPlus,
  IconSparkle,
  IconTrash,
  IconWhatsApp,
} from "@/components/Icons";
import { formatDateShort, formatDueBadge, formatINR } from "@/lib/date";
import {
  getBlockSeatNumbers,
  getSeatSlotInfo,
  getShiftLabel,
  getShiftTimeRange,
  getSuggestedWaitingForShift,
  getWhatsAppReminderUrl,
} from "@/lib/seat-utils";
import {
  AppState,
  SeatStatus,
  Shift,
  Student,
  WaitingEntry,
} from "@/lib/types";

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
}

/**
 * Colour-blind friendly seat styling:
 * each status has a distinct border style/thickness, background contrast, and indicator shape.
 */
const SEAT_CARD_STYLES: Record<SeatStatus, string> = {
  free: "border border-dashed border-emerald-600 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100/70",
  occupied: "border border-[#8CB8B2] bg-[#EEF6F5] text-[#134E4A] hover:bg-[#dfeeec]",
  expiring: "border-2 border-[#D97706] bg-[#FEF6E4] text-[#78350F] hover:bg-[#fcecc5]",
  expired: "border-2 border-rose-700 bg-[#FDF0F2] text-[#881337] hover:bg-rose-100/80",
  disabled:
    "border border-[#A8A29E] bg-[#EFECE7] text-[#57534E] cursor-pointer",
};

function StatusIndicator({ status }: { status: SeatStatus }) {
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

export function SeatMapView({
  state,
  onAssignNewToSeat,
  onAssignWaitingToSeat,
  onEditStudent,
  onDeleteStudent,
  onMarkPaid,
  onOpenSettings,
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

  const blockSections = useMemo(
    () =>
      settings.blocks.map((block) => ({
        block,
        slots: getBlockSeatNumbers(block).map((seatNumber) =>
          getSeatSlotInfo(block, seatNumber, effectiveShift, students)
        ),
      })),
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

  return (
    <div className="space-y-5">
      {/* Header + Shift Selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.seatMap.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {t.seatMap.subtitle}
          </p>
        </div>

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
      </div>

      {/* Legend & Quick Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E2D9] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#44403C]">
          <span className="inline-flex items-center gap-1.5">
            <StatusIndicator status="free" />
            {t.seatMap.legendFree} ({counts.free})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <StatusIndicator status="occupied" />
            {t.seatMap.legendOccupied} ({counts.occupied})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <StatusIndicator status="expiring" />
            {t.seatMap.legendExpiring} ({counts.expiring})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <StatusIndicator status="expired" />
            {t.seatMap.legendExpired} ({counts.expired})
          </span>
          {counts.disabled > 0 && (
            <span className="inline-flex items-center gap-1.5 text-[#57534E]">
              <StatusIndicator status="disabled" />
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
      {counts.free > 0 && suggestedForShift && (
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

      {/* Block-wise Seat Grids */}
      <div className="space-y-4">
        {blockSections.map(({ block, slots }) => {
          const disabledInBlock = slots.filter((s) => s.isDisabled).length;
          const freeInBlock = slots.filter((s) => s.isAvailableForShift).length;
          const cols = Math.max(1, block.seatsPerRow);

          return (
            <section
              key={block.id}
              className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2D9] pb-2.5">
                <h2 className="text-sm font-semibold text-[#1C1917] sm:text-base">
                  {block.name}
                </h2>
                <p className="text-xs text-[#57534E]">
                  {block.seatCount} {t.common.seats} ·{" "}
                  <span className="font-semibold text-[#065F46]">
                    {freeInBlock} {t.common.free}
                  </span>
                  {disabledInBlock > 0
                    ? ` · ${disabledInBlock} ${t.common.blocked}`
                    : ""}
                </p>
              </div>

              <div className="-mx-1 overflow-x-auto px-1 pb-1">
                <div
                  className="grid gap-2 sm:gap-2.5"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(70px, 1fr))`,
                  }}
                >
                  {slots.map((slot) => {
                    const firstName = slot.occupant?.name.split(" ")[0] ?? "";
                    const hasOtherShift =
                      effectiveShift !== "full_day" &&
                      slot.isAvailableForShift &&
                      slot.allOccupants.length > 0;

                    return (
                      <button
                        key={slot.seatId}
                        type="button"
                        onClick={() =>
                          setActiveSeat({
                            blockId: slot.blockId,
                            seatNumber: slot.seatNumber,
                          })
                        }
                        aria-label={`${t.common.seat} ${slot.displayLabel}, ${slot.status}${slot.occupant ? `, ${slot.occupant.name}` : ""}`}
                        style={
                          slot.isDisabled
                            ? {
                                backgroundImage:
                                  "repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(87,83,78,0.12) 5px, rgba(87,83,78,0.12) 10px)",
                              }
                            : undefined
                        }
                        className={`relative flex min-h-[72px] flex-col items-start justify-between rounded-xl p-2 text-left transition active:scale-[0.98] ${SEAT_CARD_STYLES[slot.status]}`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className={`truncate text-xs font-bold ${
                              slot.isDisabled ? "line-through" : ""
                            }`}
                          >
                            {slot.displayLabel}
                          </span>
                          <StatusIndicator status={slot.status} />
                        </div>

                        {slot.isDisabled ? (
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
                            {t.seatMap.statusBlocked}
                          </p>
                        ) : slot.occupant ? (
                          <div className="w-full">
                            <p className="truncate text-[11px] font-semibold leading-tight">
                              {firstName}
                            </p>
                            <p className="truncate text-[10px] opacity-80">
                              {slot.occupant.examTarget}
                            </p>
                          </div>
                        ) : (
                          <div className="w-full">
                            <p className="text-[11px] font-semibold">
                              {t.seatMap.statusFree}
                            </p>
                            {hasOtherShift && (
                              <p className="truncate text-[10px] opacity-80">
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
                  })}
                </div>
              </div>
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

                {activeSlot.allOccupants.length > 1 && (
                  <div className="rounded-xl border border-[#E7E2D9] p-3">
                    <p className="text-xs font-semibold text-[#57534E]">
                      {t.seatMap.allShiftStudents}
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {activeSlot.allOccupants.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="font-medium text-[#1C1917]">
                            {s.name}
                          </span>
                          <span className="rounded bg-[#F4EFE6] px-2 py-0.5 text-[#44403C]">
                            {getShiftLabel(settings, s.shift)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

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
