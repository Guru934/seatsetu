"use client";

import React, { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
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
  const { t, lang } = useLanguage();
  const { settings, students, payments } = state;
  const [subTab, setSubTab] = useState<"due" | "history">("due");
  const [filter, setFilter] = useState<DueFilter>("all");
  const [payingStudent, setPayingStudent] = useState<Student | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("UPI");

  const monthPrefix = currentMonthPrefix();
  const thisMonthPaymentsCount = payments.filter((p) =>
    p.paidDate.startsWith(monthPrefix)
  ).length;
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
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.fees.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">{t.fees.subtitle}</p>
        </div>

        <div className="inline-flex w-fit rounded-xl border border-[#E7E2D9] bg-white p-1">
          <button
            type="button"
            onClick={() => setSubTab("due")}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition sm:text-sm ${
              subTab === "due"
                ? "bg-teal-700 text-white"
                : "text-[#57534E] hover:bg-[#FAF7F2]"
            }`}
          >
            {t.fees.tabDue(students.length)}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("history")}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition sm:text-sm ${
              subTab === "history"
                ? "bg-teal-700 text-white"
                : "text-[#57534E] hover:bg-[#FAF7F2]"
            }`}
          >
            {t.fees.tabHistory(payments.length)}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-rose-200 bg-[#FDF0F2] p-4">
          <p className="text-xs font-semibold text-[#881337]">
            {t.fees.overdueCard}
          </p>
          <p className="font-display mt-1 text-2xl font-semibold text-[#4C0519]">
            {formatINR(overdueAmount)}
          </p>
          <p className="mt-0.5 text-xs text-[#881337]">
            {t.fees.overduePending(overdueStudents.length)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-4">
          <p className="text-xs font-semibold text-[#134E4A]">
            {t.fees.collectedCard}
          </p>
          <p className="font-display mt-1 text-2xl font-semibold text-[#115E59]">
            {formatINR(thisMonthCollection)}
          </p>
          <p className="mt-0.5 text-xs text-[#134E4A]">
            {t.fees.collectedLogged(thisMonthPaymentsCount)}
          </p>
        </div>
      </div>

      {subTab === "due" ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: t.fees.filterAll },
                { id: "overdue", label: t.fees.filterOverdue },
                { id: "expiring", label: t.fees.filterExpiring },
                { id: "week", label: t.fees.filterWeek },
              ] as { id: DueFilter; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition ${
                  filter === item.id
                    ? "bg-teal-700 text-white"
                    : "border border-[#E7E2D9] bg-white text-[#44403C] hover:bg-[#F4EFE6]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {sortedStudents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-300 bg-[#EFFAF5] px-6 py-12 text-center">
              <p className="text-base font-semibold text-[#065F46]">
                {t.fees.emptyFiltered}
              </p>
              <p className="mt-1 text-xs text-[#047857]">
                {t.fees.emptyFilteredSub}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedStudents.map((student) => {
                const diff = daysUntil(student.feeDueDate);
                const seatLabel = formatStudentSeatLabel(
                  settings,
                  student.blockId,
                  student.seatNumber,
                  true,
                  true
                );
                const upiPayUrl = getUpiPayUrl(settings, student);
                const borderClass =
                  diff < 0
                    ? "border-rose-300 bg-[#FDF0F2]/55"
                    : diff <= 3
                    ? "border-[#F3DFB6] bg-[#FEF6E4]/65"
                    : "border-[#E7E2D9] bg-white";

                return (
                  <div
                    key={student.id}
                    className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${borderClass}`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#1C1917]">
                          {student.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            diff < 0
                              ? "bg-rose-100 text-[#881337]"
                              : diff <= 3
                              ? "bg-[#FEF6E4] text-[#92400E] ring-1 ring-[#F3DFB6]"
                              : "bg-[#EFFAF5] text-[#065F46]"
                          }`}
                        >
                          {formatDueBadge(student.feeDueDate, lang)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#57534E]">
                        {t.common.seat} {seatLabel} ·{" "}
                        {getShiftLabel(settings, student.shift)} ·{" "}
                        {student.examTarget} · {t.fees.duePrefix}{" "}
                        {formatDateShort(student.feeDueDate)}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">
                        {formatINR(student.monthlyFee)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {upiPayUrl && (
                        <a
                          href={upiPayUrl}
                          title={`${t.fees.upiPay} ${formatINR(student.monthlyFee)} · ${settings.upiId}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
                        >
                          <IconWallet className="h-4 w-4 text-[#57534E]" />
                          {t.fees.upiPay}
                        </a>
                      )}
                      <a
                        href={getWhatsAppReminderUrl(student, settings)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-[#EFFAF5] px-3.5 text-xs font-semibold text-[#065F46] transition hover:bg-emerald-100 sm:flex-none"
                      >
                        <IconWhatsApp className="h-4 w-4" />
                        {t.fees.waRemind}
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setPayingStudent(student);
                          setMethod("UPI");
                        }}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800 sm:flex-none"
                      >
                        <IconCheck className="h-4 w-4" />
                        {t.fees.markPaid}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white">
          {sortedPayments.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#57534E]">
              {t.fees.emptyHistory}
            </div>
          ) : (
            <div className="divide-y divide-[#E7E2D9]">
              {sortedPayments.map((pay) => (
                <div
                  key={pay.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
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
                        pay.seatNumber,
                        true,
                        true
                      )}{" "}
                      · {getShiftLabel(settings, pay.shift)} ·{" "}
                      {formatDateShort(pay.paidDate)} · {pay.monthLabel}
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
        </div>
      )}

      {/* Mark Paid Modal */}
      <Modal
        open={payingStudent !== null}
        onClose={() => setPayingStudent(null)}
        title={t.fees.modalTitle}
        subtitle={
          payingStudent
            ? `${payingStudent.name} · ${t.common.seat} ${formatStudentSeatLabel(settings, payingStudent.blockId, payingStudent.seatNumber)}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {payingStudent && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-4 text-center">
              <p className="text-xs font-medium text-[#134E4A]">
                {t.fees.amountReceived}
              </p>
              <p className="font-display mt-0.5 text-3xl font-semibold text-[#115E59]">
                {formatINR(payingStudent.monthlyFee)}
              </p>
              <p className="mt-1 text-xs text-[#134E4A]">
                {t.fees.advanceNote}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[#44403C]">
                {t.fees.paymentMode}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["UPI", "Cash"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold transition ${
                      method === m
                        ? "border-teal-700 bg-[#EEF6F4] text-[#115E59]"
                        : "border-[#D6CFC2] bg-white text-[#44403C] hover:bg-[#FAF7F2]"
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
                className="min-h-[44px] flex-1 rounded-xl border border-[#D6CFC2] text-sm font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onMarkPaid(payingStudent, method);
                  setPayingStudent(null);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {t.fees.confirmPaid}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
