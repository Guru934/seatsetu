"use client";

import React, { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { IconCheck, IconWallet, IconWhatsApp } from "@/components/Icons";
import {
  currentMonthPrefix,
  daysUntil,
  formatDateShort,
  formatDueBadge,
  formatINR,
} from "@/lib/date";
import {
  formatStudentSeatLabel,
  getShiftLabel,
  getUpiPayUrl,
  getWhatsAppReminderUrl,
} from "@/lib/seat-utils";
import { AppState, PaymentMethod, Student } from "@/lib/types";

interface FeesViewProps {
  state: AppState;
  onMarkPaid: (student: Student, method: PaymentMethod) => void;
}

type DueFilter = "all" | "overdue" | "expiring" | "week";

export function FeesView({ state, onMarkPaid }: FeesViewProps) {
  const { settings, students, payments } = state;
  const [subTab, setSubTab] = useState<"due" | "history">("due");
  const [filter, setFilter] = useState<DueFilter>("all");
  const [payingStudent, setPayingStudent] = useState<Student | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("UPI");

  const monthPrefix = currentMonthPrefix();
  const thisMonthCollection = payments
    .filter((p) => p.paidDate.startsWith(monthPrefix))
    .reduce((sum, p) => sum + p.amount, 0);

  const overdueStudents = students.filter((s) => daysUntil(s.feeDueDate) < 0);
  const overdueAmount = overdueStudents.reduce((sum, s) => sum + s.monthlyFee, 0);

  const sortedStudents = useMemo(() => {
    return [...students]
      .filter((s) => {
        const d = daysUntil(s.feeDueDate);
        if (filter === "overdue") return d < 0;
        if (filter === "expiring") return d >= 0 && d <= 3;
        if (filter === "week") return d <= 7;
        return true;
      })
      .sort((a, b) => daysUntil(a.feeDueDate) - daysUntil(b.feeDueDate));
  }, [students, filter]);

  const sortedPayments = useMemo(
    () => [...payments].sort((a, b) => b.paidDate.localeCompare(a.paidDate)),
    [payments]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Fees & WhatsApp Reminders
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Due date sorted list — 1 tap me Hinglish WhatsApp reminder ya Mark Paid
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setSubTab("due")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
              subTab === "due"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Due List ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("history")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
              subTab === "history"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            History ({payments.length})
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <p className="text-xs font-semibold text-rose-700">Overdue Fees</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-900">
            {formatINR(overdueAmount)}
          </p>
          <p className="mt-0.5 text-xs text-rose-700">
            {overdueStudents.length} students pending
          </p>
        </div>
        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4">
          <p className="text-xs font-semibold text-teal-800">
            This Month Collected
          </p>
          <p className="mt-1 text-2xl font-extrabold text-teal-950">
            {formatINR(thisMonthCollection)}
          </p>
          <p className="mt-0.5 text-xs text-teal-800">
            {payments.filter((p) => p.paidDate.startsWith(monthPrefix)).length}{" "}
            payments logged
          </p>
        </div>
      </div>

      {subTab === "due" ? (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "All Students" },
                { id: "overdue", label: "Overdue" },
                { id: "expiring", label: "Expiring (≤3d)" },
                { id: "week", label: "Due ≤7 Days" },
              ] as { id: DueFilter; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filter === item.id
                    ? "bg-teal-700 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {sortedStudents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 px-6 py-12 text-center">
              <p className="text-base font-bold text-emerald-900">
                Is filter me koi pending fee nahi hai
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Sab students clear hain!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedStudents.map((student) => {
                const diff = daysUntil(student.feeDueDate);
                const seatLabel = formatStudentSeatLabel(
                  settings,
                  student.blockId,
                  student.seatNumber
                );
                const upiPayUrl = getUpiPayUrl(settings, student);
                const borderClass =
                  diff < 0
                    ? "border-rose-300 bg-rose-50/40"
                    : diff <= 3
                    ? "border-amber-300 bg-amber-50/40"
                    : "border-slate-200 bg-white";

                return (
                  <div
                    key={student.id}
                    className={`flex flex-col gap-3 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between ${borderClass}`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          {student.name}
                        </h3>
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
                      <p className="mt-1 text-xs text-slate-600">
                        Seat {seatLabel} •{" "}
                        {getShiftLabel(settings, student.shift)} •{" "}
                        {student.examTarget} • Due:{" "}
                        {formatDateShort(student.feeDueDate)}
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                        {formatINR(student.monthlyFee)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {upiPayUrl && (
                        <a
                          href={upiPayUrl}
                          title={`UPI Pay ${formatINR(student.monthlyFee)} to ${settings.upiId}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100"
                        >
                          <IconWallet className="h-4 w-4" />
                          UPI Pay
                        </a>
                      )}
                      <a
                        href={getWhatsAppReminderUrl(student, settings)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:flex-none"
                      >
                        <IconWhatsApp className="h-4 w-4" />
                        WhatsApp Remind
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setPayingStudent(student);
                          setMethod("UPI");
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 sm:flex-none"
                      >
                        <IconCheck className="h-4 w-4" />
                        Mark Paid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {sortedPayments.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Abhi koi payment history record nahi hai.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sortedPayments.map((pay) => (
                <div
                  key={pay.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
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
                      {formatDateShort(pay.paidDate)} • {pay.monthLabel}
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
        </div>
      )}

      {/* Mark Paid Confirmation Modal */}
      <Modal
        open={payingStudent !== null}
        onClose={() => setPayingStudent(null)}
        title="Payment Record Karein"
        subtitle={
          payingStudent
            ? `${payingStudent.name} • Seat ${formatStudentSeatLabel(settings, payingStudent.blockId, payingStudent.seatNumber)}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {payingStudent && (
          <div className="space-y-4">
            <div className="rounded-xl bg-teal-50 p-3.5 text-center">
              <p className="text-xs font-medium text-teal-800">Amount Received</p>
              <p className="mt-0.5 text-3xl font-extrabold text-teal-950">
                {formatINR(payingStudent.monthlyFee)}
              </p>
              <p className="mt-1 text-xs text-teal-700">
                Due date apne aap 1 mahina aage badh jayega
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Payment Mode
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["UPI", "Cash"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                      method === m
                        ? "border-teal-700 bg-teal-50 text-teal-800"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPayingStudent(null)}
                className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onMarkPaid(payingStudent, method);
                  setPayingStudent(null);
                }}
                className="flex-1 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Confirm Paid
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
