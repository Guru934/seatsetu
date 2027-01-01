"use client";

import React, { useMemo, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconDownload,
  IconRupee,
  IconUsers,
} from "@/components/Icons";
import {
  currentMonthPrefix,
  formatDateShort,
  formatINR,
  formatMonthHeading,
} from "@/lib/date";
import {
  buildMonthlyReport,
  exportPaymentsCsv,
  exportStudentsCsv,
} from "@/lib/reports";
import { formatStudentSeatLabel, getShiftLabel } from "@/lib/seat-utils";
import { AppState, ExpenseRecord } from "@/lib/types";
import { ExpensesSection } from "./ExpensesSection";

interface ReportsViewProps {
  state: AppState;
  isOwner?: boolean;
  onAddExpense?: (expense: Omit<ExpenseRecord, "id">) => void;
  onUpdateExpense?: (expense: ExpenseRecord) => void;
  onDeleteExpense?: (expenseId: string) => void;
}

export function ReportsView({
  state,
  isOwner = true,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
}: ReportsViewProps) {
  const { t, lang } = useLanguage();
  const { settings } = state;
  const [monthPrefix, setMonthPrefix] = useState(currentMonthPrefix());

  const report = useMemo(
    () => buildMonthlyReport(state, monthPrefix),
    [state, monthPrefix]
  );

  return (
    <div className="space-y-6">
      {/* Header + Month Picker + CSV Exports */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.reports.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {t.reports.subtitle(formatMonthHeading(monthPrefix))}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <input
            type="month"
            aria-label={t.reports.monthAria}
            value={monthPrefix}
            onChange={(e) => {
              if (e.target.value) setMonthPrefix(e.target.value);
            }}
            className="col-span-2 min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 sm:w-auto"
          />
          <button
            type="button"
            onClick={() => exportStudentsCsv(state)}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
          >
            <IconDownload className="h-3.5 w-3.5 shrink-0" />
            {t.reports.studentsCsv}
          </button>
          <button
            type="button"
            onClick={() => exportPaymentsCsv(state, monthPrefix)}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            <IconDownload className="h-3.5 w-3.5 shrink-0" />
            {t.reports.paymentsCsv}
          </button>
        </div>
      </div>

      {/* Collection / Expenses / Profit KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:gap-4">
        <div className="rounded-2xl border border-teal-800 bg-[#115E59] p-4 text-white">
          <div className="flex items-center justify-between text-teal-100">
            <span className="text-xs font-semibold">{t.reports.collected}</span>
            <IconRupee className="h-4 w-4" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold tabular-nums">
            {formatINR(report.collectedAmount)}
          </p>
          <p className="mt-1 text-xs text-teal-100">
            {t.reports.paymentsSplit(
              report.collectedCount,
              formatINR(report.upiAmount),
              formatINR(report.cashAmount)
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-[#FDF0F2] p-4">
          <div className="flex items-center justify-between text-[#881337]">
            <span className="text-xs font-semibold">{t.reports.expensesCard}</span>
            <IconRupee className="h-4 w-4 text-rose-700" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-[#4C0519] tabular-nums">
            {formatINR(report.totalExpenses)}
          </p>
          <p className="mt-1 text-xs text-[#881337]">
            {t.reports.expensesSub(report.monthExpenses.length)}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            report.netProfit >= 0
              ? "border-emerald-200 bg-[#EFFAF5]"
              : "border-rose-300 bg-[#FDF0F2]"
          }`}
        >
          <div
            className={`flex items-center justify-between ${
              report.netProfit >= 0 ? "text-[#065F46]" : "text-[#881337]"
            }`}
          >
            <span className="text-xs font-semibold">{t.reports.profitCard}</span>
            <IconRupee className="h-4 w-4" />
          </div>
          <p
            className={`font-display mt-2 text-2xl font-semibold tabular-nums ${
              report.netProfit >= 0 ? "text-[#065F46]" : "text-[#881337]"
            }`}
          >
            {report.netProfit < 0
              ? `−${formatINR(Math.abs(report.netProfit))}`
              : formatINR(report.netProfit)}
          </p>
          <p
            className={`mt-1 text-xs ${
              report.netProfit >= 0 ? "text-[#047857]" : "text-[#9F1239]"
            }`}
          >
            {t.reports.profitSub}
          </p>
        </div>
      </div>

      {/* Secondary KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
        <div className="col-span-2 rounded-2xl border border-[#F3DFB6] bg-[#FEF6E4] p-3.5 sm:col-span-1 sm:p-4">
          <div className="flex items-center justify-between text-[#92400E]">
            <span className="text-xs font-semibold">{t.reports.pending}</span>
            <IconAlert className="h-4 w-4 text-[#B45309]" />
          </div>
          <p className="font-display mt-1.5 text-xl font-semibold text-[#78350F] sm:text-2xl">
            {formatINR(report.pendingAmount)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#92400E]">
            {t.reports.pendingSub(
              report.pendingCount,
              report.overdueCount,
              formatINR(report.overdueAmount)
            )}
          </p>
          <p className="mt-0.5 text-[10px] font-medium text-[#92400E]/80">
            {lang === "hinglish"
              ? "Overdue + is mahine due"
              : "Overdue + due this month"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[#57534E]">
            <span className="text-xs font-semibold">
              {t.reports.newStudents}
            </span>
            <IconUsers className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="font-display mt-1.5 text-xl font-semibold text-[#065F46] sm:text-2xl">
            {report.newStudents.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E]">
            {t.reports.joinedThisMonth}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[#57534E]">
            <span className="text-xs font-semibold">
              {t.reports.leftStudents}
            </span>
            <IconUsers className="h-4 w-4 text-rose-700" />
          </div>
          <p className="font-display mt-1.5 text-xl font-semibold text-[#881337] sm:text-2xl">
            {report.leftStudents.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E]">
            {t.reports.leftThisMonth}
          </p>
        </div>
      </div>

      {/* Expenses Section (Owner add/edit/delete; reports permission view) */}
      <ExpensesSection
        expenses={report.monthExpenses}
        byCategory={report.expenseByCategory}
        totalExpenses={report.totalExpenses}
        defaultMonthPrefix={monthPrefix}
        isOwner={isOwner}
        onAddExpense={onAddExpense}
        onUpdateExpense={onUpdateExpense}
        onDeleteExpense={onDeleteExpense}
      />

      {/* Shift-wise Occupancy */}
      <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-[#1C1917]">
          {t.reports.shiftOccupancyTitle}
        </h2>
        <p className="text-xs text-[#57534E]">{t.reports.shiftOccupancySub}</p>

        {/* Physical seat summary strip (matches Dashboard & Seat Map exactly) */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2">
            <p className="text-[11px] font-medium text-[#57534E]">
              {lang === "hinglish" ? "Physical bhari" : "Physical occupied"}
            </p>
            <p className="text-sm font-bold tabular-nums text-teal-800">
              {report.occupancySummary.occupiedSeats} /{" "}
              {report.occupancySummary.enabledSeats} (
              {report.occupancySummary.occupancyPct}%)
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-[#EFFAF5] px-3 py-2">
            <p className="text-[11px] font-medium text-[#047857]">
              {lang === "hinglish" ? "Puri khali" : "Completely free"}
            </p>
            <p className="text-sm font-bold tabular-nums text-[#065F46]">
              {report.occupancySummary.freeSeats} {t.common.seats}
            </p>
          </div>
          <div className="rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 py-2">
            <p className="text-[11px] font-medium text-[#115E59]">
              {lang === "hinglish" ? "Half-booked" : "Half-booked"}
            </p>
            <p className="text-sm font-bold tabular-nums text-[#115E59]">
              {report.occupancySummary.halfSeats} {t.common.seats}
            </p>
          </div>
          <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2">
            <p className="text-[11px] font-medium text-[#57534E]">
              {lang === "hinglish" ? "Full booked" : "Full booked"}
            </p>
            <p className="text-sm font-bold tabular-nums text-[#1C1917]">
              {report.occupancySummary.fullSeats} {t.common.seats}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {report.shiftOccupancy.map((row) => (
            <div key={row.shiftId} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="font-semibold text-[#1C1917]">
                  {row.shiftName}{" "}
                  <span className="text-xs font-normal text-[#57534E]">
                    ({t.reports.enrolledLabel(row.studentsCount)})
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#44403C]">
                  {row.occupiedSeats} / {row.totalEnabledSeats}{" "}
                  {lang === "hinglish" ? "bhari" : "blocked"} ·{" "}
                  <span className="text-[#065F46]">
                    {row.freeSeats} {t.common.free}
                  </span>{" "}
                  · <span className="text-teal-800">{row.occupancyPct}%</span>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4EFE6]">
                <div
                  className="h-full rounded-full bg-teal-700 transition-all"
                  style={{ width: `${Math.min(100, row.occupancyPct)}%` }}
                />
              </div>
              {row.overlapBlockedCount > 0 && (
                <p className="text-[11px] text-[#57534E]">
                  {row.shiftId === "full_day"
                    ? lang === "hinglish"
                      ? `${row.studentsCount} Full Day + ${row.overlapBlockedCount} partial-shift seats overlap`
                      : `${row.studentsCount} Full Day + ${row.overlapBlockedCount} partial-shift seats overlap`
                    : lang === "hinglish"
                    ? `${row.studentsCount} is shift ke + ${row.overlapBlockedCount} Full Day seats overlap`
                    : `${row.studentsCount} direct + ${row.overlapBlockedCount} Full Day seats overlap`}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* New & Left Students */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-[#1C1917]">
            {t.reports.newListTitle(report.newStudents.length)}
          </h2>
          {report.newStudents.length === 0 ? (
            <p className="mt-3 text-sm text-[#57534E]">
              {t.reports.newListEmpty}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#E7E2D9]">
              {report.newStudents.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1C1917]">
                      {st.name}
                    </p>
                    <p className="text-xs text-[#57534E]">
                      {t.common.seat}{" "}
                      {formatStudentSeatLabel(
                        settings,
                        st.blockId,
                        st.seatNumber
                      )}{" "}
                      · {getShiftLabel(settings, st.shift)} ·{" "}
                      {t.students.joinedPrefix} {formatDateShort(st.joinDate)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#065F46]">
                    {formatINR(st.monthlyFee)}
                    {t.common.perMonth}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-[#1C1917]">
            {t.reports.leftListTitle(report.leftStudents.length)}
          </h2>
          {report.leftStudents.length === 0 ? (
            <p className="mt-3 text-sm text-[#57534E]">
              {t.reports.leftListEmpty}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#E7E2D9]">
              {report.leftStudents.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1C1917]">
                      {st.name}
                    </p>
                    <p className="text-xs text-[#57534E]">
                      {t.common.seat}{" "}
                      {formatStudentSeatLabel(
                        settings,
                        st.blockId,
                        st.seatNumber
                      )}{" "}
                      · {getShiftLabel(settings, st.shift)}
                      {st.leftDate
                        ? ` · ${t.reports.leftOn} ${formatDateShort(st.leftDate)}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#FDF0F2] px-2 py-0.5 text-[11px] font-semibold text-[#881337]">
                    {t.reports.leftBadge}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Payments Received */}
      <section className="overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2D9] px-4 py-3.5 sm:px-5">
          <h2 className="text-base font-semibold text-[#1C1917]">
            {t.reports.paymentsTableTitle(report.monthPayments.length)}
          </h2>
          <button
            type="button"
            onClick={() => exportPaymentsCsv(state, monthPrefix)}
            className="text-xs font-semibold text-teal-800 hover:underline"
          >
            {t.reports.downloadCsv}
          </button>
        </div>

        {report.monthPayments.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#57534E]">
            {t.reports.paymentsEmpty}
          </div>
        ) : (
          <div className="divide-y divide-[#E7E2D9]">
            {report.monthPayments.map((pay) => (
              <div
                key={pay.id}
                className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1C1917]">
                    {pay.studentName}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {t.common.seat}{" "}
                    {formatStudentSeatLabel(
                      settings,
                      pay.blockId,
                      pay.seatNumber
                    )}{" "}
                    · {getShiftLabel(settings, pay.shift)} ·{" "}
                    {formatDateShort(pay.paidDate)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold text-[#065F46]">
                    +{formatINR(pay.amount)}
                  </p>
                  <span className="inline-block rounded border border-[#E7E2D9] bg-[#FAF7F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#44403C]">
                    {pay.method}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
