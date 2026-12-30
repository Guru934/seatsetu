"use client";

import React from "react";
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconGrid,
  IconPlus,
  IconRupee,
  IconUsers,
  IconWhatsApp,
} from "@/components/Icons";
import {
  currentMonthPrefix,
  daysUntil,
  formatDateShort,
  formatDueBadge,
  formatINR,
} from "@/lib/date";
import {
  formatStudentSeatLabel,
  getDisabledSeatsCount,
  getEnabledSeatsCount,
  getFreeSeatsCount,
  getShiftLabel,
  getShiftTimeRange,
  getTotalSeats,
  getWhatsAppReminderUrl,
} from "@/lib/seat-utils";
import { AppState, Student } from "@/lib/types";

interface DashboardViewProps {
  state: AppState;
  onNavigate: (
    tab:
      | "dashboard"
      | "seats"
      | "students"
      | "fees"
      | "waiting"
      | "reports"
      | "settings"
  ) => void;
  onMarkPaid: (student: Student) => void;
  onOpenAddStudent: () => void;
}

export function DashboardView({
  state,
  onNavigate,
  onMarkPaid,
  onOpenAddStudent,
}: DashboardViewProps) {
  const { settings, students, payments, waitingList } = state;

  const totalSeats = getTotalSeats(settings);
  const disabledSeats = getDisabledSeatsCount(settings);
  const enabledSeats = getEnabledSeatsCount(settings);

  // Unique physical seats that have at least one occupant in any shift
  const occupiedSeatSet = new Set(students.map((s) => s.seatId));
  const occupiedSeats = occupiedSeatSet.size;
  const freeSeats = Math.max(0, enabledSeats - occupiedSeats);

  // Fees due within 7 days (including overdue)
  const overdueStudents = students
    .filter((s) => daysUntil(s.feeDueDate) < 0)
    .sort((a, b) => daysUntil(a.feeDueDate) - daysUntil(b.feeDueDate));
  const overdueAmount = overdueStudents.reduce((sum, s) => sum + s.monthlyFee, 0);
  const dueThisWeek = students
    .filter((s) => daysUntil(s.feeDueDate) <= 7)
    .sort((a, b) => daysUntil(a.feeDueDate) - daysUntil(b.feeDueDate));
  const dueThisWeekAmount = dueThisWeek.reduce((sum, s) => sum + s.monthlyFee, 0);
  const overdueCount = overdueStudents.length;

  // This month collection
  const monthPrefix = currentMonthPrefix();
  const thisMonthPayments = payments.filter((p) =>
    p.paidDate.startsWith(monthPrefix)
  );
  const thisMonthCollection = thisMonthPayments.reduce(
    (sum, p) => sum + p.amount,
    0
  );

  const recentPayments = [...payments]
    .sort((a, b) => b.paidDate.localeCompare(a.paidDate))
    .slice(0, 5);

  const occupancyPct = Math.round(
    (occupiedSeats / Math.max(1, enabledSeats)) * 100
  );
  const greetingName = settings.ownerName?.split(" ")[0] || "Owner";

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Namaste, {greetingName} ji
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {settings.libraryName} • {settings.area}
            {settings.city ? `, ${settings.city}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddStudent}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
        >
          <IconPlus className="h-4 w-4" />
          Add Student
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Total Seats</span>
            <IconGrid className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {totalSeats}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {settings.blocks.length}{" "}
            {settings.blocks.length === 1 ? "block" : "blocks"}
            {disabledSeats > 0 ? ` • ${disabledSeats} blocked` : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Occupied</span>
            <IconUsers className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-teal-700">
            {occupiedSeats}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {occupancyPct}% active seats
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Free Seats</span>
            <IconCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {freeSeats}
          </p>
          <p className="mt-1 text-xs text-slate-500">Poori tarah khaali</p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-semibold">Due This Week</span>
            <IconAlert className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-900">
            {dueThisWeek.length}
          </p>
          <p className="mt-1 text-xs text-amber-800">
            {formatINR(dueThisWeekAmount)}
            {overdueCount > 0 ? ` • ${overdueCount} overdue` : ""}
          </p>
        </div>

        <div className="col-span-2 rounded-2xl border border-teal-200 bg-teal-700 p-4 text-white shadow-sm lg:col-span-1">
          <div className="flex items-center justify-between text-teal-100">
            <span className="text-xs font-semibold">This Month</span>
            <IconRupee className="h-4 w-4 text-teal-100" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">
            {formatINR(thisMonthCollection)}
          </p>
          <p className="mt-1 text-xs text-teal-100">
            {thisMonthPayments.length} payments received
          </p>
        </div>
      </div>

      {/* Shift availability strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            Shift-wise Seat Availability
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("seats")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
          >
            Open Seat Map
            <IconArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div
          className={`mt-3 grid gap-2.5 sm:gap-4 ${
            settings.shifts.length === 1
              ? "grid-cols-1"
              : settings.shifts.length === 2
              ? "grid-cols-2"
              : "grid-cols-3"
          }`}
        >
          {settings.shifts.map((shift) => {
            const freeCount = getFreeSeatsCount(settings, students, shift.id);
            return (
              <button
                key={shift.id}
                type="button"
                onClick={() => onNavigate("seats")}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-teal-300 hover:bg-teal-50/40"
              >
                <p className="text-xs font-bold text-slate-900">{shift.name}</p>
                <p className="text-[11px] text-slate-500">
                  {getShiftTimeRange(settings, shift.id)}
                </p>
                <p className="mt-1.5 text-sm font-extrabold text-emerald-700">
                  {freeCount} free
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Overdue Alert Banner + List */}
      {overdueStudents.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50/80 p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <IconAlert className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-rose-900">
                  {overdueStudents.length}{" "}
                  {overdueStudents.length === 1 ? "Student" : "Students"} Overdue •{" "}
                  {formatINR(overdueAmount)}
                </h2>
                <p className="text-xs text-rose-700">
                  Due date nikal chuki hai — turant WhatsApp reminder bhejein ya mark paid karein
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("fees")}
              className="text-xs font-semibold text-rose-800 hover:underline"
            >
              Open Fees →
            </button>
          </div>

          <div className="mt-3 divide-y divide-rose-200/70">
            {overdueStudents.slice(0, 5).map((student) => {
              const seatLabel = formatStudentSeatLabel(
                settings,
                student.blockId,
                student.seatNumber
              );
              return (
                <div
                  key={student.id}
                  className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-rose-950">
                        {student.name}
                      </p>
                      <span className="rounded-full bg-rose-200/80 px-2 py-0.5 text-[11px] font-semibold text-rose-900">
                        {formatDueBadge(student.feeDueDate)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-rose-800">
                      Seat {seatLabel} •{" "}
                      {getShiftLabel(settings, student.shift)} •{" "}
                      {formatINR(student.monthlyFee)} (Due{" "}
                      {formatDateShort(student.feeDueDate)})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={getWhatsAppReminderUrl(student, settings)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
                    >
                      <IconWhatsApp className="h-3.5 w-3.5" />
                      Remind
                    </a>
                    <button
                      type="button"
                      onClick={() => onMarkPaid(student)}
                      className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-800"
                    >
                      Mark Paid
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Two-column lists */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Urgent Fees */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Fees Due & Overdue
              </h2>
              <p className="text-xs text-slate-500">
                Agle 7 din me due hone wale students
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("fees")}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              View All
            </button>
          </div>

          {dueThisWeek.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-emerald-200 bg-emerald-50/60 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-emerald-800">
                Sab clear hai!
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Agle 7 din me kisi student ki fee due nahi hai.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {dueThisWeek.slice(0, 5).map((student) => {
                const diff = daysUntil(student.feeDueDate);
                const isOverdue = diff < 0;
                const seatLabel = formatStudentSeatLabel(
                  settings,
                  student.blockId,
                  student.seatNumber
                );
                return (
                  <div
                    key={student.id}
                    className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {student.name}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isOverdue
                              ? "bg-rose-100 text-rose-700"
                              : diff <= 3
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {formatDueBadge(student.feeDueDate)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Seat {seatLabel} •{" "}
                        {getShiftLabel(settings, student.shift)} •{" "}
                        {student.examTarget} •{" "}
                        <span className="font-semibold text-slate-700">
                          {formatINR(student.monthlyFee)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={getWhatsAppReminderUrl(student, settings)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                      >
                        <IconWhatsApp className="h-3.5 w-3.5" />
                        Remind
                      </a>
                      <button
                        type="button"
                        onClick={() => onMarkPaid(student)}
                        className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                      >
                        Mark Paid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right column: Recent Payments + Waiting List summary */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Recent Payments
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("fees")}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                History
              </button>
            </div>
            {recentPayments.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                Abhi koi payment record nahi hai.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {recentPayments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {pay.studentName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Seat{" "}
                        {formatStudentSeatLabel(
                          settings,
                          pay.blockId,
                          pay.seatNumber
                        )}{" "}
                        • {formatDateShort(pay.paidDate)} • {pay.method}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-emerald-700">
                      +{formatINR(pay.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Waiting List
                </h2>
                <p className="text-xs text-slate-500">
                  {waitingList.length} students seat ka wait kar rahe hain
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("waiting")}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Manage
              </button>
            </div>
            {waitingList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Waiting list khaali hai.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {waitingList.slice(0, 3).map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {w.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {getShiftLabel(settings, w.preferredShift)} •{" "}
                        {w.examTarget}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-teal-700">
                      {formatINR(w.budgetFee)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
