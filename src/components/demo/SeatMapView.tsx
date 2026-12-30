"use client";

import React, { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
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

const SEAT_CARD_STYLES: Record<SeatStatus, string> = {
  free: "border-emerald-300 border-dashed bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/80",
  occupied: "border-teal-200 bg-teal-50/80 text-teal-950 hover:bg-teal-100/70",
  expiring: "border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100/80",
  expired: "border-rose-400 bg-rose-50 text-rose-950 hover:bg-rose-100/80",
  disabled:
    "border-slate-300 bg-slate-200/80 text-slate-500 cursor-pointer opacity-80",
};

const DOT_STYLES: Record<SeatStatus, string> = {
  free: "bg-emerald-500",
  occupied: "bg-teal-600",
  expiring: "bg-amber-500",
  expired: "bg-rose-600",
  disabled: "bg-slate-400",
};

export function SeatMapView({
  state,
  onAssignNewToSeat,
  onAssignWaitingToSeat,
  onEditStudent,
  onDeleteStudent,
  onMarkPaid,
  onOpenSettings,
}: SeatMapViewProps) {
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Visual Seat Map
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Kisi bhi seat pe tap karein — student details dekhein ya assign karein
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {availableShifts.map((sh) => {
            const active = effectiveShift === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                onClick={() => setSelectedShift(sh.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {sh.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend & Quick Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${DOT_STYLES.free}`} />
            Free ({counts.free})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${DOT_STYLES.occupied}`} />
            Occupied ({counts.occupied})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${DOT_STYLES.expiring}`} />
            Expiring ≤3d ({counts.expiring})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${DOT_STYLES.expired}`} />
            Expired ({counts.expired})
          </span>
          {counts.disabled > 0 && (
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span className={`h-2.5 w-2.5 rounded-full ${DOT_STYLES.disabled}`} />
              Blocked ({counts.disabled})
            </span>
          )}
        </div>
        <span className="text-xs font-medium text-slate-500">
          {getShiftLabel(settings, effectiveShift)}:{" "}
          {getShiftTimeRange(settings, effectiveShift)}
        </span>
      </div>

      {/* Suggested Waiting Student Banner */}
      {counts.free > 0 && suggestedForShift && (
        <div className="flex flex-col gap-2 rounded-2xl border border-teal-200 bg-teal-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
              <IconSparkle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-teal-950">
                {counts.free} seat free hai! Suggested next: {suggestedForShift.name}
              </p>
              <p className="text-xs text-teal-800">
                {getShiftLabel(settings, suggestedForShift.preferredShift)} shift •{" "}
                {suggestedForShift.examTarget} • Budget{" "}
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
            className="shrink-0 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            Assign to Free Seat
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
              className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                  {block.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {block.seatCount} seats •{" "}
                  <span className="font-semibold text-emerald-700">
                    {freeInBlock} free
                  </span>
                  {disabledInBlock > 0 ? ` • ${disabledInBlock} blocked` : ""}
                </p>
              </div>

              <div className="overflow-x-auto pb-1">
                <div
                  className="grid gap-2 sm:gap-2.5"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(68px, 1fr))`,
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
                        style={
                          slot.isDisabled
                            ? {
                                backgroundImage:
                                  "repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(100,116,139,0.12) 5px, rgba(100,116,139,0.12) 10px)",
                              }
                            : undefined
                        }
                        className={`relative flex min-h-[72px] flex-col items-start justify-between rounded-xl border p-2 text-left transition active:scale-[0.98] ${SEAT_CARD_STYLES[slot.status]}`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className={`truncate text-xs font-extrabold ${
                              slot.isDisabled ? "line-through" : ""
                            }`}
                          >
                            {slot.displayLabel}
                          </span>
                          {slot.isDisabled ? (
                            <IconBan className="h-3 w-3 shrink-0 text-slate-500" />
                          ) : (
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${DOT_STYLES[slot.status]}`}
                            />
                          )}
                        </div>

                        {slot.isDisabled ? (
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Blocked
                          </p>
                        ) : slot.occupant ? (
                          <div className="w-full">
                            <p className="truncate text-[11px] font-bold leading-tight">
                              {firstName}
                            </p>
                            <p className="truncate text-[9px] opacity-75">
                              {slot.occupant.examTarget}
                            </p>
                          </div>
                        ) : (
                          <div className="w-full">
                            <p className="text-[11px] font-semibold">Free</p>
                            {hasOtherShift && (
                              <p className="truncate text-[9px] opacity-70">
                                {slot.allOccupants.length === 1
                                  ? `${getShiftLabel(settings, slot.allOccupants[0].shift)[0]} occ`
                                  : "Shared"}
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
            ? `Seat ${activeSlot.displayLabel} (${activeSlot.blockName})`
            : ""
        }
        subtitle={`${getShiftLabel(settings, effectiveShift)} Shift (${getShiftTimeRange(settings, effectiveShift)})`}
      >
        {activeSlot && (
          <div className="space-y-4">
            {activeSlot.isDisabled ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-300 bg-slate-100 p-4 text-center">
                  <IconBan className="mx-auto h-7 w-7 text-slate-500" />
                  <p className="mt-2 text-sm font-bold text-slate-800">
                    Ye seat disabled / blocked hai
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Blocked seat par student assign nahi ho sakta. Re-enable karne ke liye Settings kholein.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSeat(null);
                    onOpenSettings();
                  }}
                  className="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  Open Settings to Enable
                </button>
              </div>
            ) : activeSlot.occupant ? (
              <>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">
                        {activeSlot.occupant.name}
                      </h4>
                      <p className="text-xs text-slate-500">
                        +91 {activeSlot.occupant.phone} •{" "}
                        {activeSlot.occupant.examTarget}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        activeSlot.status === "expired"
                          ? "bg-rose-100 text-rose-700"
                          : activeSlot.status === "expiring"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-teal-100 text-teal-800"
                      }`}
                    >
                      {formatDueBadge(activeSlot.occupant.feeDueDate)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-slate-100 bg-white p-2.5">
                      <p className="text-slate-500">Shift</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {getShiftLabel(settings, activeSlot.occupant.shift)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-white p-2.5">
                      <p className="text-slate-500">Monthly Fee</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {formatINR(activeSlot.occupant.monthlyFee)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-white p-2.5">
                      <p className="text-slate-500">Join Date</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {formatDateShort(activeSlot.occupant.joinDate)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-white p-2.5">
                      <p className="text-slate-500">Fee Due Date</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {formatDateShort(activeSlot.occupant.feeDueDate)}
                      </p>
                    </div>
                  </div>
                </div>

                {activeSlot.allOccupants.length > 1 && (
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-slate-600">
                      Is seat ke saare shift students:
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {activeSlot.allOccupants.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="font-medium text-slate-800">
                            {s.name}
                          </span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                            {getShiftLabel(settings, s.shift)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSlot.occupant) onMarkPaid(activeSlot.occupant);
                      setActiveSeat(null);
                    }}
                    className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                  >
                    Mark Paid (+1 mo)
                  </button>
                  <a
                    href={getWhatsAppReminderUrl(activeSlot.occupant, settings)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
                  >
                    <IconWhatsApp className="h-4 w-4" />
                    WhatsApp Remind
                  </a>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      const st = activeSlot.occupant;
                      setActiveSeat(null);
                      if (st) onEditStudent(st);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-teal-700"
                  >
                    <IconEdit className="h-3.5 w-3.5" />
                    Edit Student
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const st = activeSlot.occupant;
                      setActiveSeat(null);
                      if (st) onDeleteStudent(st);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                    Vacate / Remove
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/70 p-4 text-center">
                  <p className="text-sm font-bold text-emerald-900">
                    Seat {activeSlot.displayLabel}{" "}
                    {getShiftLabel(settings, effectiveShift)} shift me FREE hai!
                  </p>
                  {activeSlot.allOccupants.length > 0 && (
                    <p className="mt-1 text-xs text-emerald-800">
                      Note: Doosri shift me{" "}
                      {activeSlot.allOccupants
                        .map(
                          (s) =>
                            `${s.name} (${getShiftLabel(settings, s.shift)})`
                        )
                        .join(", ")}{" "}
                      hain.
                    </p>
                  )}
                </div>

                {suggestedForShift && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800">
                      <IconSparkle className="h-3.5 w-3.5" />
                      Suggested from Waiting List
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {suggestedForShift.name}
                        </p>
                        <p className="text-xs text-slate-600">
                          {suggestedForShift.examTarget} •{" "}
                          {getShiftLabel(
                            settings,
                            suggestedForShift.preferredShift
                          )}{" "}
                          • {formatINR(suggestedForShift.budgetFee)}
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
                        className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
                      >
                        Assign Now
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
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  <IconPlus className="h-4 w-4" />
                  Assign New Student to Seat {activeSlot.displayLabel}
                </button>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
