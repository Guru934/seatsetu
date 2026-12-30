"use client";

import React from "react";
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
  SeatOccupancySummary,
  getWaitingSuggestionForShift,
} from "@/lib/seat-occupancy";
import {
  getFeeStatus,
  getShiftLabel,
  getShiftTimeRange,
  getWhatsAppReminderUrl,
} from "@/lib/seat-utils";
import { LibrarySettings, Shift, Student, WaitingEntry } from "@/lib/types";

interface SeatDetailModalProps {
  summary: SeatOccupancySummary | null;
  settings: LibrarySettings;
  waitingList: WaitingEntry[];
  onClose: () => void;
  onAssignNewToSeat: (blockId: string, seatNumber: number, shift: Shift) => void;
  onAssignWaitingToSeat: (
    entry: WaitingEntry,
    blockId: string,
    seatNumber: number
  ) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onOpenFees?: () => void;
  onOpenSettings: () => void;
}

export function SeatDetailModal({
  summary,
  settings,
  waitingList,
  onClose,
  onAssignNewToSeat,
  onAssignWaitingToSeat,
  onEditStudent,
  onDeleteStudent,
  onOpenFees,
  onOpenSettings,
}: SeatDetailModalProps) {
  const { t, lang } = useLanguage();

  const subtitle = summary
    ? summary.isDisabled
      ? t.seatMap.statusBlocked
      : summary.occupancyState === "free"
      ? t.seatMap.legendFree
      : summary.occupancyState === "half"
      ? `${t.seatMap.legendHalf} · ${t.seatMap.legendHalfSub}`
      : t.seatMap.legendFull
    : "";

  const fullDayWaiting = summary?.isFullDayFree
    ? waitingList.find((w) => w.preferredShift === "full_day") ?? null
    : null;

  const renderStudentCard = (student: Student, heading: string) => {
    const feeStatus = getFeeStatus(student.feeDueDate);
    return (
      <div className="space-y-3 rounded-2xl border border-[#E7E2D9] bg-[#FAF7F2] p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
              {heading}
            </p>
            <h4 className="mt-0.5 truncate text-base font-semibold text-[#1C1917]">
              {student.name}
            </h4>
            <p className="text-xs text-[#57534E]">
              +91 {student.phone} · {student.examTarget}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              feeStatus === "expired"
                ? "bg-[#FDF0F2] text-[#881337]"
                : feeStatus === "expiring"
                ? "bg-[#FEF6E4] text-[#92400E]"
                : "bg-[#EEF6F4] text-[#115E59]"
            }`}
          >
            {formatDueBadge(student.feeDueDate, lang)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl border border-[#E7E2D9] bg-white p-2">
            <p className="text-[#57534E]">{t.seatMap.fieldMonthlyFee}</p>
            <p className="mt-0.5 font-semibold text-[#1C1917]">
              {formatINR(student.monthlyFee)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E7E2D9] bg-white p-2">
            <p className="text-[#57534E]">{t.seatMap.fieldDueDate}</p>
            <p className="mt-0.5 font-semibold text-[#1C1917]">
              {formatDateShort(student.feeDueDate)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {onOpenFees && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFees();
              }}
              className="min-h-[40px] rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {lang === "hinglish" ? "Fees me kholein" : "Open in Fees"}
            </button>
          )}
          <a
            href={getWhatsAppReminderUrl(student, settings, lang)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-[#EFFAF5] px-3 text-xs font-semibold text-[#065F46] transition hover:bg-emerald-100"
          >
            <IconWhatsApp className="h-4 w-4" />
            {t.seatMap.whatsappRemind}
          </a>
        </div>

        <div className="flex items-center justify-between border-t border-[#E7E2D9] pt-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditStudent(student);
            }}
            className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-semibold text-[#44403C] hover:text-teal-800"
          >
            <IconEdit className="h-3.5 w-3.5" />
            {t.seatMap.editStudent}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onDeleteStudent(student);
            }}
            className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800"
          >
            <IconTrash className="h-3.5 w-3.5" />
            {t.seatMap.vacateRemove}
          </button>
        </div>
      </div>
    );
  };

  return (
    <Modal
      open={summary !== null}
      onClose={onClose}
      title={
        summary
          ? `${t.common.seat} ${summary.displayLabel} (${summary.blockName})`
          : ""
      }
      subtitle={subtitle}
    >
      {summary && (
        <div className="space-y-4">
          {summary.isDisabled ? (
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
                  onClose();
                  onOpenSettings();
                }}
                className="min-h-[44px] w-full rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                {t.seatMap.openSettingsToEnable}
              </button>
            </div>
          ) : (
            <>
              {/* Shift-wise breakdown */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  {t.seatMap.shiftBreakdownTitle}
                </p>

                {summary.fullDayOccupant ? (
                  renderStudentCard(
                    summary.fullDayOccupant,
                    `${getShiftLabel(settings, "full_day")} · ${getShiftTimeRange(
                      settings,
                      "full_day"
                    )}`
                  )
                ) : (
                  summary.shiftSlots.map((slot) => {
                    const shiftHeading = `${slot.config.name} · ${getShiftTimeRange(
                      settings,
                      slot.shift
                    )}`;
                    if (slot.occupant) {
                      return (
                        <div key={slot.shift}>
                          {renderStudentCard(slot.occupant, shiftHeading)}
                        </div>
                      );
                    }

                    const waitingMatch = getWaitingSuggestionForShift(
                      waitingList,
                      slot.shift
                    );

                    return (
                      <div
                        key={slot.shift}
                        className="space-y-2.5 rounded-2xl border border-dashed border-emerald-500 bg-[#EFFAF5] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[#065F46]">
                              {shiftHeading}
                            </p>
                            <p className="text-xs font-bold text-emerald-700">
                              {t.seatMap.statusFree}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onAssignNewToSeat(
                                summary.blockId,
                                summary.seatNumber,
                                slot.shift
                              );
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800"
                          >
                            <IconPlus className="h-3.5 w-3.5" />
                            {t.seatMap.assignShiftBtn(slot.config.name)}
                          </button>
                        </div>

                        {waitingMatch && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 py-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#92400E]">
                                <IconSparkle className="h-3 w-3 shrink-0" />
                                <span>{t.seatMap.suggestedFromWait}</span>
                              </p>
                              <p className="mt-0.5 break-words text-xs font-semibold leading-snug text-[#1C1917]">
                                {waitingMatch.name} · {waitingMatch.examTarget}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onAssignWaitingToSeat(
                                  waitingMatch,
                                  summary.blockId,
                                  summary.seatNumber
                                );
                              }}
                              className="min-h-[34px] shrink-0 rounded-lg bg-[#B45309] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#92400E]"
                            >
                              {t.seatMap.assignNow}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Full Day availability row */}
              {!summary.fullDayOccupant && (
                <div className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                        {t.seatMap.fullDayAvailability}
                      </p>
                      <p
                        className={`mt-0.5 text-xs font-semibold ${
                          summary.isFullDayFree
                            ? "text-[#065F46]"
                            : "text-[#57534E]"
                        }`}
                      >
                        {summary.isFullDayFree
                          ? t.seatMap.fullDayAvailable
                          : t.seatMap.fullDayUnavailable}
                      </p>
                    </div>
                    {summary.isFullDayFree && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onAssignNewToSeat(
                            summary.blockId,
                            summary.seatNumber,
                            "full_day"
                          );
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-teal-700 bg-white px-3 text-xs font-semibold text-teal-800 transition hover:bg-[#EEF6F4]"
                      >
                        <IconPlus className="h-3.5 w-3.5" />
                        {t.seatMap.assignShiftBtn(
                          getShiftLabel(settings, "full_day")
                        )}
                      </button>
                    )}
                  </div>

                  {summary.isFullDayFree && fullDayWaiting && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#92400E]">
                          <IconSparkle className="h-3 w-3 shrink-0" />
                          <span>{t.seatMap.suggestedFromWait}</span>
                        </p>
                        <p className="mt-0.5 break-words text-xs font-semibold leading-snug text-[#1C1917]">
                          {fullDayWaiting.name} · {fullDayWaiting.examTarget}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onAssignWaitingToSeat(
                            fullDayWaiting,
                            summary.blockId,
                            summary.seatNumber
                          );
                        }}
                        className="min-h-[34px] shrink-0 rounded-lg bg-[#B45309] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#92400E]"
                      >
                        {t.seatMap.assignNow}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
