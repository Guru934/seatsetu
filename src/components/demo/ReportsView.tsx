"use client";

import React, { useMemo, useState } from "react";
import { IconDownload, IconRupee, IconUsers, IconAlert } from "@/components/Icons";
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
import { AppState } from "@/lib/types";

interface ReportsViewProps {
  state: AppState;
}

export function ReportsView({ state }: ReportsViewProps) {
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Monthly Report
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {formatMonthHeading(monthPrefix)} — Collection, pending, admissions aur shift occupancy
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthPrefix}
            onChange={(e) => {
              if (e.target.value) setMonthPrefix(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          />
          <button
            type="button"
            onClick={() => exportStudentsCsv(state)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <IconDownload className="h-3.5 w-3.5" />
            Students CSV
          </button>
          <button
            type="button"
            onClick={() => exportPaymentsCsv(state, monthPrefix)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
          >
            <IconDownload className="h-3.5 w-3.5" />
            Payments CSV
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-teal-200 bg-teal-700 p-4 text-white shadow-sm">
          <div className="flex items-center justify-between text-teal-100">
            <span className="text-xs font-semibold">Collected</span>
            <IconRupee className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">
            {formatINR(report.collectedAmount)}
          </p>
          <p className="mt-1 text-xs text-teal-100">
            {report.collectedCount} payments • UPI {formatINR(report.upiAmount)} / Cash{" "}
            {formatINR(report.cashAmount)}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-semibold">Pending</span>
            <IconAlert className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-900">
            {formatINR(report.pendingAmount)}
          </p>
          <p className="mt-1 text-xs text-amber-800">
            {report.pendingCount} students ({report.overdueCount} overdue •{" "}
            {formatINR(report.overdueAmount)})
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-semibold">Naye Students</span>
            <IconUsers className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-900">
            {report.newStudents.length}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Is mahine joined
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-rose-800">
            <span className="text-xs font-semibold">Chhode Hue</span>
            <IconUsers className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-rose-900">
            {report.leftStudents.length}
          </p>
          <p className="mt-1 text-xs text-rose-700">
            Is mahine left / inactive
          </p>
        </div>
      </div>

      {/* Shift-wise Occupancy */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold text-slate-900">
          Shift-wise Occupancy
        </h2>
        <p className="text-xs text-slate-500">
          Active students aur seat occupancy percentage per shift
        </p>

        <div className="mt-4 space-y-4">
          {report.shiftOccupancy.map((row) => (
            <div key={row.shiftId} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="font-semibold text-slate-900">
                  {row.shiftName}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    ({row.studentsCount} enrolled)
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-700">
                  {row.occupiedSeats} / {row.totalEnabledSeats} seats •{" "}
                  <span className="text-teal-700">{row.occupancyPct}%</span>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all"
                  style={{ width: `${Math.min(100, row.occupancyPct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* New & Left Students Lists */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-base font-bold text-slate-900">
            Naye Students ({report.newStudents.length})
          </h2>
          {report.newStudents.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Is mahine koi naya admission record nahi hua.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {report.newStudents.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {st.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Seat{" "}
                      {formatStudentSeatLabel(
                        settings,
                        st.blockId,
                        st.seatNumber
                      )}{" "}
                      • {getShiftLabel(settings, st.shift)} • Joined{" "}
                      {formatDateShort(st.joinDate)}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700">
                    {formatINR(st.monthlyFee)}/mo
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-base font-bold text-slate-900">
            Chhode Hue Students ({report.leftStudents.length})
          </h2>
          {report.leftStudents.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Is mahine kisi student ne seat nahi chhodi.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {report.leftStudents.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {st.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Seat{" "}
                      {formatStudentSeatLabel(
                        settings,
                        st.blockId,
                        st.seatNumber
                      )}{" "}
                      • {getShiftLabel(settings, st.shift)}
                      {st.leftDate ? ` • Left ${formatDateShort(st.leftDate)}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                    Left
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Payments Table for Selected Month */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <h2 className="text-base font-bold text-slate-900">
            Payments Received ({report.monthPayments.length})
          </h2>
          <button
            type="button"
            onClick={() => exportPaymentsCsv(state, monthPrefix)}
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            Download CSV
          </button>
        </div>

        {report.monthPayments.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Is mahine koi payment record nahi hai.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {report.monthPayments.map((pay) => (
              <div
                key={pay.id}
                className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {pay.studentName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Seat{" "}
                    {formatStudentSeatLabel(
                      settings,
                      pay.blockId,
                      pay.seatNumber
                    )}{" "}
                    • {getShiftLabel(settings, pay.shift)} •{" "}
                    {formatDateShort(pay.paidDate)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-emerald-700">
                    +{formatINR(pay.amount)}
                  </p>
                  <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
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
