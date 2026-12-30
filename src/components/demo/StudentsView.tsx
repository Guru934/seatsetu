"use client";

import React, { useMemo, useState } from "react";
import {
  IconEdit,
  IconPlus,
  IconSearch,
  IconTrash,
  IconWhatsApp,
} from "@/components/Icons";
import {
  daysUntil,
  formatDateShort,
  formatDueBadge,
  formatINR,
} from "@/lib/date";
import {
  formatStudentSeatLabel,
  getShiftLabel,
  getWhatsAppReminderUrl,
} from "@/lib/seat-utils";
import { AppState, Shift, Student } from "@/lib/types";

interface StudentsViewProps {
  state: AppState;
  onAddStudent: () => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onMarkPaid: (student: Student) => void;
}

export function StudentsView({
  state,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onMarkPaid,
}: StudentsViewProps) {
  const { settings, students } = state;
  const [query, setQuery] = useState("");
  const [shiftFilter, setShiftFilter] = useState<"all" | Shift>("all");
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const overdueCount = useMemo(
    () => students.filter((s) => daysUntil(s.feeDueDate) < 0).length,
    [students]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...students]
      .filter((s) => (shiftFilter === "all" ? true : s.shift === shiftFilter))
      .filter((s) => (onlyOverdue ? daysUntil(s.feeDueDate) < 0 : true))
      .filter((s) => {
        if (!q) return true;
        const seatLabel = formatStudentSeatLabel(
          settings,
          s.blockId,
          s.seatNumber
        ).toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          String(s.seatNumber).includes(q) ||
          seatLabel.includes(q) ||
          s.examTarget.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const blockCompare = a.blockId.localeCompare(b.blockId);
        if (blockCompare !== 0) return blockCompare;
        return a.seatNumber - b.seatNumber;
      });
  }, [students, settings, query, shiftFilter, onlyOverdue]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Students Directory
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Total {students.length} enrolled students • Search, add, edit ya remove karein
          </p>
        </div>
        <button
          type="button"
          onClick={onAddStudent}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
        >
          <IconPlus className="h-4 w-4" />
          Add Student
        </button>
      </div>

      {/* Search + Shift Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone, seat or exam (BPSC, SSC...)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShiftFilter("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              shiftFilter === "all"
                ? "bg-teal-700 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Shifts
          </button>
          {settings.shifts.map((sh) => {
            const active = shiftFilter === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                onClick={() => setShiftFilter(sh.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-teal-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {sh.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setOnlyOverdue((v) => !v)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              onlyOverdue
                ? "bg-rose-700 text-white"
                : overdueCount > 0
                ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Overdue ({overdueCount})
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-bold text-slate-900">
            Koi student nahi mila
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Search filter clear karein ya naya student add karein.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            {(query || shiftFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setShiftFilter("all");
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear Filter
              </button>
            )}
            <button
              type="button"
              onClick={onAddStudent}
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Add Student
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Seat & Shift</th>
                    <th className="px-4 py-3">Exam</th>
                    <th className="px-4 py-3">Monthly Fee</th>
                    <th className="px-4 py-3">Due Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((student) => {
                    const diff = daysUntil(student.feeDueDate);
                    const seatLabel = formatStudentSeatLabel(
                      settings,
                      student.blockId,
                      student.seatNumber
                    );
                    return (
                      <tr
                        key={student.id}
                        className={`transition ${
                          diff < 0
                            ? "bg-rose-50/50 hover:bg-rose-50"
                            : "hover:bg-slate-50/70"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {student.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            +91 {student.phone} • Joined{" "}
                            {formatDateShort(student.joinDate)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                            {seatLabel}
                          </span>
                          <span className="ml-2 text-xs font-medium text-slate-600">
                            {getShiftLabel(settings, student.shift)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                            {student.examTarget}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {formatINR(student.monthlyFee)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              diff < 0
                                ? "bg-rose-100 text-rose-700"
                                : diff <= 3
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {formatDueBadge(student.feeDueDate)}
                          </span>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatDateShort(student.feeDueDate)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <a
                              href={getWhatsAppReminderUrl(student, settings)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send WhatsApp Reminder"
                              className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 transition hover:bg-emerald-100"
                            >
                              <IconWhatsApp className="h-4 w-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => onEditStudent(student)}
                              title="Edit student"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                            >
                              <IconEdit className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteStudent(student)}
                              title="Remove student"
                              className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 transition hover:bg-rose-50"
                            >
                              <IconTrash className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((student) => {
              const diff = daysUntil(student.feeDueDate);
              const seatLabel = formatStudentSeatLabel(
                settings,
                student.blockId,
                student.seatNumber
              );
              return (
                <div
                  key={student.id}
                  className={`rounded-2xl border p-4 shadow-sm ${
                    diff < 0
                      ? "border-rose-300 bg-rose-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{student.name}</p>
                      <p className="text-xs text-slate-500">
                        +91 {student.phone} • {student.examTarget}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        diff < 0
                          ? "bg-rose-100 text-rose-700"
                          : diff <= 3
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {formatDueBadge(student.feeDueDate)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-800">
                      Seat {seatLabel}
                    </span>
                    <span className="rounded-md bg-teal-50 px-2 py-0.5 font-medium text-teal-800">
                      {getShiftLabel(settings, student.shift)}
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatINR(student.monthlyFee)}/mo
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => onMarkPaid(student)}
                      className="flex-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Mark Paid
                    </button>
                    <a
                      href={getWhatsAppReminderUrl(student, settings)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-700"
                      aria-label="WhatsApp reminder"
                    >
                      <IconWhatsApp className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onEditStudent(student)}
                      className="rounded-lg border border-slate-200 p-2 text-slate-600"
                      aria-label="Edit student"
                    >
                      <IconEdit className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteStudent(student)}
                      className="rounded-lg border border-rose-200 p-2 text-rose-600"
                      aria-label="Delete student"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
