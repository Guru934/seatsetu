"use client";

import React, { useEffect, useMemo, useState } from "react";
import { HelpHint } from "@/components/HelpHint";
import { Modal } from "@/components/Modal";
import { ReceiptModal, ReceiptViewData } from "@/components/ReceiptModal";
import { WhatsAppPreviewModal } from "@/components/WhatsAppPreviewModal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconCheck,
  IconMore,
  IconWhatsApp,
  IconX,
} from "@/components/Icons";
import { getPortalUrl } from "@/lib/attendance";
import {
  currentMonthPrefix,
  daysUntil,
  formatDateShort,
  formatDueBadge,
  formatINR,
  todayISO,
} from "@/lib/date";
import {
  CLAIM_DISABLE_REJECT_THRESHOLD,
  buildReceiptWhatsAppUrl,
  formatClaimTimeIST,
  getClaimExpiryISO,
  getEffectiveClaimStatus,
  getStudentBalanceSummary,
  getStudentRejectedClaimCount,
} from "@/lib/payments";
import {
  formatLocation,
  formatStudentSeatLabel,
  getShiftLabel,
} from "@/lib/seat-utils";
import {
  AppState,
  PaymentClaim,
  PaymentMethod,
  PaymentRecord,
  Student,
} from "@/lib/types";

interface FeesViewProps {
  state: AppState;
  canViewReports?: boolean;
  highlightStudentId?: string | null;
  onHighlightDone?: () => void;
  onMarkPaid: (
    student: Student,
    method: PaymentMethod,
    opts?: {
      amount?: number;
      note?: string;
      utrRef?: string;
      paidDate?: string;
    },
    onCreated?: (payment: PaymentRecord) => void
  ) => void;
  onApplyDiscount?: (student: Student, amount: number, reason: string) => void;
  onApproveClaim?: (
    claim: PaymentClaim,
    method: PaymentMethod,
    note?: string
  ) => void;
  onRejectClaim?: (claim: PaymentClaim, reason: string) => void;
  onToggleClaimsDisabled?: (student: Student, disabled: boolean) => void;
}

type DueFilter = "all" | "overdue" | "expiring" | "week" | "partial";

export function FeesView({
  state,
  canViewReports = true,
  highlightStudentId,
  onHighlightDone,
  onMarkPaid,
  onApplyDiscount,
  onApproveClaim,
  onRejectClaim,
  onToggleClaimsDisabled,
}: FeesViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students, payments } = state;
  const [subTab, setSubTab] = useState<"due" | "history">("due");
  const [filter, setFilter] = useState<DueFilter>("all");
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightStudentId) return;
    setSubTab("due");
    setFilter("all");
    setActiveHighlightId(highlightStudentId);
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`fee-student-${highlightStudentId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 80);
    const clearTimer = window.setTimeout(() => {
      setActiveHighlightId(null);
      onHighlightDone?.();
    }, 2200);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightStudentId, onHighlightDone]);

  // Record payment modal state
  const [payingStudent, setPayingStudent] = useState<Student | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  const [amountInput, setAmountInput] = useState("");
  const [paidDateInput, setPaidDateInput] = useState(todayISO());
  const [paymentNote, setPaymentNote] = useState("");
  const [payError, setPayError] = useState<string | null>(null);

  // Compact card overflow menu (Discount / Waive)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handleClickOutside = () => setOpenMenuId(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    window.addEventListener("click", handleClickOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [openMenuId]);

  // Discount modal state
  const [discountStudent, setDiscountStudent] = useState<Student | null>(null);
  const [discountInput, setDiscountInput] = useState("");
  const [discountReasonInput, setDiscountReasonInput] = useState("");

  // Compact claim verification banner toggle (keeps due list high on screen)
  const [claimsExpanded, setClaimsExpanded] = useState(false);

  // Claim verification modals
  const [approvingClaim, setApprovingClaim] = useState<PaymentClaim | null>(null);
  const [claimMethod, setClaimMethod] = useState<PaymentMethod>("UPI");
  const [claimNote, setClaimNote] = useState("");
  const [rejectingClaim, setRejectingClaim] = useState<PaymentClaim | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Receipt modal + WhatsApp reminder preview modal
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(
    null
  );
  const [waPreviewStudent, setWaPreviewStudent] = useState<Student | null>(null);

  const monthPrefix = currentMonthPrefix();
  const thisMonthPaymentsCount = payments.filter((p) =>
    p.paidDate.startsWith(monthPrefix)
  ).length;
  const thisMonthCollection = payments
    .filter((p) => p.paidDate.startsWith(monthPrefix))
    .reduce((sum, p) => sum + p.amount, 0);

  const overdueStudents = students.filter((s) => daysUntil(s.feeDueDate) < 0);
  const overdueAmount = overdueStudents.reduce(
    (sum, s) => sum + getStudentBalanceSummary(s).balanceDue,
    0
  );

  // Count only students who actually have a fee due (overdue, due within 7 days, or partial balance due)
  const dueStudentsCount = useMemo(
    () =>
      students.filter((s) => {
        const d = daysUntil(s.feeDueDate);
        const bal = getStudentBalanceSummary(s);
        return d <= 7 || (bal.hasPartialOrDiscount && bal.balanceDue > 0);
      }).length,
    [students]
  );

  const pendingClaims = useMemo(
    () =>
      (state.paymentClaims ?? [])
        .filter((c) => getEffectiveClaimStatus(c) === "pending")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.paymentClaims]
  );

  const pendingClaimsTotal = useMemo(
    () => pendingClaims.reduce((sum, c) => sum + c.amount, 0),
    [pendingClaims]
  );

  // Students who have 2+ rejected claims or have claims disabled
  const flaggedClaimStudents = useMemo(() => {
    const out: { student: Student; rejectedCount: number }[] = [];
    for (const s of students) {
      const rejectedCount = getStudentRejectedClaimCount(
        state.paymentClaims,
        s.id
      );
      if (rejectedCount >= CLAIM_DISABLE_REJECT_THRESHOLD || s.claimsDisabled) {
        out.push({ student: s, rejectedCount });
      }
    }
    return out;
  }, [students, state.paymentClaims]);

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const sortedStudents = useMemo(() => {
    return [...students]
      .filter((s) => {
        const d = daysUntil(s.feeDueDate);
        const bal = getStudentBalanceSummary(s);
        if (filter === "overdue") return d < 0;
        if (filter === "expiring") return d >= 0 && d <= 3;
        if (filter === "week") return d <= 7;
        if (filter === "partial") return bal.hasPartialOrDiscount;
        return true;
      })
      .sort((a, b) => daysUntil(a.feeDueDate) - daysUntil(b.feeDueDate));
  }, [students, filter]);

  const sortedPayments = useMemo(
    () =>
      [...payments].sort((a, b) => {
        const dateCmp = b.paidDate.localeCompare(a.paidDate);
        if (dateCmp !== 0) return dateCmp;
        return (b.receiptNo || "").localeCompare(a.receiptNo || "");
      }),
    [payments]
  );

  function openPayModal(student: Student) {
    const bal = getStudentBalanceSummary(student);
    setPayingStudent(student);
    setMethod("Cash");
    setAmountInput(String(bal.balanceDue > 0 ? bal.balanceDue : student.monthlyFee));
    setPaidDateInput(todayISO());
    setPaymentNote("");
    setPayError(null);
  }

  function openDiscountModal(student: Student) {
    setOpenMenuId(null);
    setDiscountStudent(student);
    setDiscountInput(String(student.discountAmount || 0));
    setDiscountReasonInput(student.discountReason || "");
  }

  function handleConfirmPay() {
    if (!payingStudent) return;
    const parsed = Math.round(Number(amountInput));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setPayError(t.fees.invalidAmount);
      return;
    }
    onMarkPaid(
      payingStudent,
      method,
      {
        amount: parsed,
        paidDate: paidDateInput || todayISO(),
        note: paymentNote.trim() || undefined,
      },
      (createdPayment) => {
        setSelectedPayment(createdPayment);
      }
    );
    setPayingStudent(null);
  }

  const payingBalance = payingStudent
    ? getStudentBalanceSummary(payingStudent)
    : null;
  const parsedPayAmount = Math.round(Number(amountInput) || 0);
  const isPartEntry =
    payingBalance !== null &&
    parsedPayAmount > 0 &&
    parsedPayAmount < payingBalance.balanceDue;

  const receiptViewData: ReceiptViewData | null = selectedPayment
    ? (() => {
        const st = studentById.get(selectedPayment.studentId);
        const totalFee = st?.monthlyFee;
        const paidTotal = st
          ? selectedPayment.isPartial
            ? Math.max(selectedPayment.amount, st.paidTowardsDue || 0)
            : st.monthlyFee - (selectedPayment.discountAmount || 0)
          : selectedPayment.amount;
        const balanceDue = st
          ? selectedPayment.isPartial
            ? getStudentBalanceSummary(st).balanceDue
            : 0
          : 0;
        return {
          libraryName: settings.libraryName,
          libraryArea: formatLocation(settings.area, settings.city),
          receiptNo:
            selectedPayment.receiptNo ||
            selectedPayment.id.slice(0, 8).toUpperCase(),
          studentName: selectedPayment.studentName,
          seatShiftLabel: `${t.common.seat} ${formatStudentSeatLabel(
            settings,
            selectedPayment.blockId,
            selectedPayment.seatNumber,
            true,
            true
          )} · ${getShiftLabel(settings, selectedPayment.shift)}`,
          amount: selectedPayment.amount,
          totalFee,
          paidTotal,
          balanceDue,
          paidDate: selectedPayment.paidDate,
          periodLabel: selectedPayment.dueDateSnapshot
            ? `${selectedPayment.monthLabel} (${t.fees.duePrefix} ${formatDateShort(
                selectedPayment.dueDateSnapshot
              )})`
            : selectedPayment.monthLabel,
          method: selectedPayment.method,
          isPartial: selectedPayment.isPartial,
          discountAmount: selectedPayment.discountAmount,
          utrRef: selectedPayment.utrRef,
          note: selectedPayment.note,
          googleReviewUrl: settings.googleReviewUrl,
          collectedByName: selectedPayment.collectedByName,
        };
      })()
    : null;

  const receiptWhatsAppUrl = selectedPayment
    ? (() => {
        const st = studentById.get(selectedPayment.studentId);
        const portalUrl = st?.portalToken
          ? `${getPortalUrl(st.portalToken)}?receipt=${encodeURIComponent(
              selectedPayment.id
            )}`
          : undefined;
        return buildReceiptWhatsAppUrl({
          payment: selectedPayment,
          studentPhone: st?.phone,
          settings,
          portalUrl,
          lang,
        });
      })()
    : undefined;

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
            {t.fees.tabDue(dueStudentsCount)}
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

      {/* First-time help hint for claim verification */}
      <HelpHint
        hintKey="fees_claim_verify"
        title={lang === "hinglish" ? "Claim Verify kya hai" : "What is Claim Verify"}
        text={
          lang === "hinglish"
            ? "Jab student apna portal kholkar UPI pay karke 'Maine pay kar diya' bhejta hai, woh yahan verification ke liye aata hai. Bank/UPI check karke Approve karein — tabhi fee paid hogi aur receipt banegi."
            : "When a student pays via UPI and taps 'I have paid' on their portal, it appears here for verification. Check your UPI/bank app and approve to mark it paid and issue a receipt."
        }
      />

      {/* Pending Payment Claims (Compact collapsible bar so Due list stays near the top) */}
      {(pendingClaims.length > 0 || flaggedClaimStudents.length > 0) && (
        <section className="rounded-2xl border border-[#F3DFB6] bg-[#FEF6E4] px-3.5 py-2.5 sm:px-4 sm:py-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#B45309] text-white">
                <IconAlert className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-xs font-semibold text-[#78350F] sm:text-sm">
                    {pendingClaims.length > 0
                      ? lang === "hinglish"
                        ? `${pendingClaims.length} payment claim verify karein`
                        : `${pendingClaims.length} payment claim${pendingClaims.length === 1 ? "" : "s"} to verify`
                      : t.fees.claimsTitle}
                  </h2>
                  {pendingClaims.length > 0 && canViewReports && (
                    <span className="rounded-full bg-[#B45309] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
                      {formatINR(pendingClaimsTotal)}
                    </span>
                  )}
                </div>
                {claimsExpanded && (
                  <p className="mt-0.5 text-[11px] text-[#92400E]">
                    {lang === "hinglish"
                      ? "UPI/bank app me UTR aur amount match karke hi approve karein. Claims 7 din me expire hote hain."
                      : "Match UTR & amount in your UPI/bank app before approving. Claims expire in 7 days."}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setClaimsExpanded((v) => !v)}
              aria-expanded={claimsExpanded}
              className="min-h-[34px] shrink-0 rounded-lg bg-[#B45309] px-3 text-xs font-semibold text-white transition hover:bg-[#92400E]"
            >
              {claimsExpanded
                ? lang === "hinglish"
                  ? "Band karein"
                  : "Hide"
                : lang === "hinglish"
                ? "Dekhein"
                : "Review"}
            </button>
          </div>

          {claimsExpanded && pendingClaims.length > 0 && (
            <div className="mt-3 space-y-2.5">
              {pendingClaims.map((claim) => {
                const st = studentById.get(claim.studentId);
                const rejectedCount = getStudentRejectedClaimCount(
                  state.paymentClaims,
                  claim.studentId
                );
                const seatLabel = st
                  ? `${t.common.seat} ${formatStudentSeatLabel(
                      settings,
                      st.blockId,
                      st.seatNumber,
                      true,
                      true
                    )} · ${getShiftLabel(settings, st.shift)}`
                  : claim.seatLabel || "";

                return (
                  <div
                    key={claim.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#F3DFB6] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#1C1917]">
                          {claim.studentName}
                        </p>
                        <span className="rounded-full bg-[#EEF6F4] px-2 py-0.5 text-xs font-bold text-[#115E59]">
                          {formatINR(claim.amount)}
                        </span>
                        {rejectedCount >= 1 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-[#881337]">
                            {lang === "hinglish"
                              ? `${rejectedCount} reject`
                              : `${rejectedCount} rejected`}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#57534E]">
                        {seatLabel ? `${seatLabel} · ` : ""}
                        {formatClaimTimeIST(claim.createdAt)}
                        {" · "}
                        <span className="text-[#92400E]">
                          {lang === "hinglish" ? "Exp:" : "Exp:"}{" "}
                          {formatDateShort(getClaimExpiryISO(claim).slice(0, 10))}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#44403C]">
                        <span className="font-semibold">{t.fees.claimUtr}:</span>{" "}
                        {claim.utrRef ? (
                          <code className="rounded bg-[#FAF7F2] px-1.5 py-0.5 font-mono font-semibold text-[#1C1917]">
                            {claim.utrRef}
                          </code>
                        ) : (
                          <span className="text-[#78716C]">{t.fees.claimNoUtr}</span>
                        )}
                        {claim.note ? ` · ${claim.note}` : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingClaim(claim);
                          setRejectReason("");
                        }}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:bg-[#FDF0F2] sm:flex-none"
                      >
                        <IconX className="h-3.5 w-3.5" />
                        {t.fees.claimReject}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setApprovingClaim(claim);
                          setClaimMethod("UPI");
                          setClaimNote(claim.note || "");
                        }}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800 sm:flex-none"
                      >
                        <IconCheck className="h-3.5 w-3.5" />
                        {t.fees.claimApprove}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Flagged students with 2+ rejections or disabled claims */}
          {claimsExpanded && flaggedClaimStudents.length > 0 && onToggleClaimsDisabled && (
            <div className="mt-3 space-y-2 border-t border-[#F3DFB6] pt-3">
              {flaggedClaimStudents.map(({ student, rejectedCount }) => (
                <div
                  key={student.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#1C1917]">
                      {student.name}
                    </span>
                    <span className="ml-2 text-[#881337]">
                      {student.claimsDisabled
                        ? lang === "hinglish"
                          ? "Claims band hain"
                          : "Claims disabled"
                        : lang === "hinglish"
                        ? `${rejectedCount} claim reject hue`
                        : `${rejectedCount} claims rejected`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleClaimsDisabled(student, !student.claimsDisabled)
                    }
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold transition ${
                      student.claimsDisabled
                        ? "bg-teal-700 text-white hover:bg-teal-800"
                        : "border border-rose-300 bg-[#FDF0F2] text-[#881337] hover:bg-rose-100"
                    }`}
                  >
                    {student.claimsDisabled
                      ? lang === "hinglish"
                        ? "Dobara chalu karein"
                        : "Re-enable claims"
                      : lang === "hinglish"
                      ? "Is student ke claim band karo"
                      : "Disable claims for student"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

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
            {canViewReports ? formatINR(thisMonthCollection) : t.staff.amountHidden}
          </p>
          <p className="mt-0.5 text-xs text-[#134E4A]">
            {canViewReports
              ? t.fees.collectedLogged(thisMonthPaymentsCount)
              : t.staff.restrictedNote}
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
                { id: "partial", label: t.fees.partPaymentLabel },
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
            <div className="space-y-2">
              {sortedStudents.map((student) => {
                const diff = daysUntil(student.feeDueDate);
                const bal = getStudentBalanceSummary(student);
                const seatLabel = formatStudentSeatLabel(
                  settings,
                  student.blockId,
                  student.seatNumber,
                  true,
                  true
                );
                const isHighlighted = activeHighlightId === student.id;
                const borderClass = isHighlighted
                  ? "border-teal-700 bg-[#EEF6F4] ring-2 ring-teal-600 ring-offset-2"
                  : diff < 0
                  ? "border-rose-300 bg-[#FDF0F2]/55"
                  : diff <= 3
                  ? "border-[#F3DFB6] bg-[#FEF6E4]/65"
                  : "border-[#E7E2D9] bg-white";

                return (
                  <div
                    id={`fee-student-${student.id}`}
                    key={student.id}
                    className={`flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 transition-all duration-300 sm:flex-row sm:items-center sm:justify-between ${borderClass}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="truncate text-sm font-semibold text-[#1C1917]">
                          {student.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            diff < 0
                              ? "bg-rose-100 text-[#881337]"
                              : diff <= 3
                              ? "bg-[#FEF6E4] text-[#92400E] ring-1 ring-[#F3DFB6]"
                              : "bg-[#EFFAF5] text-[#065F46]"
                          }`}
                        >
                          {formatDueBadge(student.feeDueDate, lang)}
                        </span>
                        <span className="text-xs font-bold text-[#1C1917] tabular-nums">
                          {formatINR(
                            bal.hasPartialOrDiscount
                              ? bal.balanceDue
                              : bal.monthlyFee
                          )}
                        </span>
                        {bal.paidTowardsDue > 0 && (
                          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                            {t.fees.paidSoFar} {formatINR(bal.paidTowardsDue)}
                          </span>
                        )}
                        {bal.discountAmount > 0 && (
                          <span
                            title={bal.discountReason}
                            className="rounded-full bg-[#EEF6F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#115E59]"
                          >
                            {t.fees.discountBadge(formatINR(bal.discountAmount))}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#57534E]">
                        {t.common.seat} {seatLabel} ·{" "}
                        {getShiftLabel(settings, student.shift)} ·{" "}
                        {t.fees.duePrefix} {formatDateShort(student.feeDueDate)}
                        {bal.hasPartialOrDiscount
                          ? ` · Fee ${formatINR(bal.monthlyFee)}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWaPreviewStudent(student)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-emerald-300 bg-[#EFFAF5] px-2.5 text-xs font-semibold text-[#065F46] transition hover:bg-emerald-100 sm:flex-none"
                      >
                        <IconWhatsApp className="h-3.5 w-3.5 shrink-0" />
                        <span className="sm:hidden">
                          {lang === "hinglish" ? "Remind" : "Remind"}
                        </span>
                        <span className="hidden sm:inline">{t.fees.waRemind}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openPayModal(student)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 sm:flex-none"
                      >
                        <IconCheck className="h-3.5 w-3.5" />
                        <span>{t.fees.markPaid}</span>
                      </button>
                      {onApplyDiscount && (
                        <div className="relative">
                          <button
                            type="button"
                            aria-label={t.fees.moreActionsAria}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId((curr) =>
                                curr === student.id ? null : student.id
                              );
                            }}
                            className="flex h-9 w-8 items-center justify-center rounded-lg border border-[#D6CFC2] bg-white text-[#57534E] transition hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                          >
                            <IconMore className="h-4 w-4" />
                          </button>
                          {openMenuId === student.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-10 z-30 w-40 overflow-hidden rounded-xl border border-[#E7E2D9] bg-white py-1 shadow-lg"
                            >
                              <button
                                type="button"
                                onClick={() => openDiscountModal(student)}
                                className="flex w-full items-center px-3 py-2 text-left text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                              >
                                {t.fees.discountLabel}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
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
                  className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[#1C1917]">
                        {pay.studentName}
                      </p>
                      {pay.receiptNo && (
                        <span className="rounded bg-[#EEF6F4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#115E59]">
                          {pay.receiptNo}
                        </span>
                      )}
                      {pay.isPartial && (
                        <span className="rounded bg-[#FEF6E4] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                          {t.fees.receiptPartialBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#57534E]">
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
                      {pay.utrRef ? ` · UTR ${pay.utrRef}` : ""}
                      {pay.collectedByName
                        ? ` · ${t.staff.receivedBy}: ${pay.collectedByName}`
                        : ""}
                    </p>
                    {pay.note && (
                      <p className="mt-0.5 text-[11px] text-[#78716C]">
                        {pay.note}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-semibold text-[#065F46]">
                        +{formatINR(pay.amount)}
                      </p>
                      <span className="inline-block rounded border border-[#E7E2D9] bg-[#FAF7F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#44403C]">
                        {pay.method}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPayment(pay)}
                      className="min-h-[36px] rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
                    >
                      {t.fees.receiptBtn}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mark Paid / Part Payment Modal */}
      <Modal
        open={payingStudent !== null}
        onClose={() => setPayingStudent(null)}
        title={t.fees.modalTitle}
        subtitle={
          payingStudent
            ? `${payingStudent.name} · ${t.common.seat} ${formatStudentSeatLabel(
                settings,
                payingStudent.blockId,
                payingStudent.seatNumber
              )}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {payingStudent && payingBalance && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3.5 text-center">
              <p className="text-xs font-medium text-[#134E4A]">
                {t.fees.balanceDue}
              </p>
              <p className="font-display mt-0.5 text-2xl font-semibold text-[#115E59]">
                {formatINR(payingBalance.balanceDue)}
              </p>
              {payingBalance.hasPartialOrDiscount && (
                <p className="mt-1 text-[11px] text-[#134E4A]">
                  Fee {formatINR(payingBalance.monthlyFee)}
                  {payingBalance.paidTowardsDue > 0
                    ? ` − ${t.fees.paidSoFar} ${formatINR(
                        payingBalance.paidTowardsDue
                      )}`
                    : ""}
                  {payingBalance.discountAmount > 0
                    ? ` − Discount ${formatINR(payingBalance.discountAmount)}`
                    : ""}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.fees.amountInputLabel}
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setPayError(null);
                  }}
                  className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm font-semibold text-[#1C1917] outline-none focus:border-teal-700"
                />
                {payingBalance.balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmountInput(String(payingBalance.balanceDue));
                      setPayError(null);
                    }}
                    className="shrink-0 rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#44403C] hover:bg-[#F4EFE6]"
                  >
                    {t.fees.fullPaymentLabel}
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-[#57534E]">
                {isPartEntry ? t.fees.partialNoteHint : t.fees.fullNoteHint}
              </p>
              {payError && (
                <p className="mt-1 text-xs font-medium text-rose-700">
                  {payError}
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[#44403C]">
                {t.fees.paymentMode}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["Cash", "UPI"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`min-h-[42px] rounded-xl border text-sm font-semibold transition ${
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

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.fees.paidDateLabel}
              </label>
              <input
                type="date"
                value={paidDateInput}
                onChange={(e) => setPaidDateInput(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.fees.noteLabel}
              </label>
              <input
                type="text"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder={t.fees.notePlaceholder}
                maxLength={120}
                className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs text-[#1C1917] outline-none focus:border-teal-700"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPayingStudent(null)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#D6CFC2] text-sm font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmPay}
                className="min-h-[44px] flex-1 rounded-xl bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {t.fees.confirmPaid}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Discount / Waive Modal */}
      <Modal
        open={discountStudent !== null}
        onClose={() => setDiscountStudent(null)}
        title={t.fees.discountModalTitle}
        subtitle={
          discountStudent
            ? `${discountStudent.name} · Fee ${formatINR(discountStudent.monthlyFee)}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {discountStudent && onApplyDiscount && (() => {
          const bal = getStudentBalanceSummary(discountStudent);
          const draftDiscount = Math.max(
            0,
            Math.min(
              discountStudent.monthlyFee,
              Math.round(Number(discountInput) || 0)
            )
          );
          const projectedBalance = Math.max(
            0,
            discountStudent.monthlyFee - bal.paidTowardsDue - draftDiscount
          );
          return (
          <div className="space-y-4">
            <div className="space-y-1 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3 text-xs text-[#134E4A]">
              <div className="flex justify-between">
                <span>{lang === "hinglish" ? "Kul fee" : "Total fee"}</span>
                <strong className="text-[#1C1917]">{formatINR(bal.monthlyFee)}</strong>
              </div>
              {bal.paidTowardsDue > 0 && (
                <div className="flex justify-between">
                  <span>{lang === "hinglish" ? "Paid (ab tak)" : "Paid so far"}</span>
                  <strong className="text-[#065F46]">-{formatINR(bal.paidTowardsDue)}</strong>
                </div>
              )}
              <div className="flex justify-between">
                <span>{lang === "hinglish" ? "Discount" : "Discount"}</span>
                <strong className="text-[#115E59]">-{formatINR(draftDiscount)}</strong>
              </div>
              <div className="flex justify-between border-t border-dashed border-[#99C5C0] pt-1">
                <span className="font-semibold">{lang === "hinglish" ? "Bacha balance" : "Balance due"}</span>
                <strong className={projectedBalance > 0 ? "text-[#881337]" : "text-[#065F46]"}>
                  {formatINR(projectedBalance)}
                </strong>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.fees.discountAmountLabel}
              </label>
              <input
                type="number"
                min={0}
                max={discountStudent.monthlyFee}
                inputMode="numeric"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm font-semibold text-[#1C1917] outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.fees.discountReasonLabel}
              </label>
              <input
                type="text"
                value={discountReasonInput}
                onChange={(e) => setDiscountReasonInput(e.target.value)}
                placeholder={t.fees.discountReasonPlaceholder}
                maxLength={120}
                className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs text-[#1C1917] outline-none focus:border-teal-700"
              />
            </div>
            <div className="flex gap-2">
              {(discountStudent.discountAmount || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyDiscount(discountStudent, 0, "");
                    setDiscountStudent(null);
                  }}
                  className="min-h-[42px] rounded-xl border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-[#FDF0F2]"
                >
                  {t.fees.discountClear}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onApplyDiscount(
                    discountStudent,
                    draftDiscount,
                    discountReasonInput.trim()
                  );
                  setDiscountStudent(null);
                }}
                className="min-h-[42px] flex-1 rounded-xl bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {t.fees.discountSave}
              </button>
            </div>
          </div>
          );
        })()}
      </Modal>

      {/* Approve Claim Modal — Verification Checklist */}
      <Modal
        open={approvingClaim !== null}
        onClose={() => setApprovingClaim(null)}
        title={t.fees.claimApproveTitle}
        subtitle={
          lang === "hinglish"
            ? "Approve karne se pehle ye 5 cheezein apne UPI/bank app me match karein."
            : "Match these 5 details in your UPI/bank app before approving."
        }
        maxWidthClass="max-w-sm"
      >
        {approvingClaim && (() => {
          const st = studentById.get(approvingClaim.studentId);
          const seatShift = st
            ? `${t.common.seat} ${formatStudentSeatLabel(
                settings,
                st.blockId,
                st.seatNumber,
                true,
                true
              )} · ${getShiftLabel(settings, st.shift)}`
            : approvingClaim.seatLabel || "—";
          return (
            <div className="space-y-3.5">
              <div className="rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3.5 text-xs text-[#134E4A]">
                <dl className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#0F766E]">
                      {lang === "hinglish" ? "Student" : "Student"}
                    </dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {approvingClaim.studentName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#0F766E]">
                      {lang === "hinglish" ? "Seat" : "Seat"}
                    </dt>
                    <dd className="font-semibold text-[#1C1917]">{seatShift}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#0F766E]">
                      {lang === "hinglish" ? "Amount" : "Amount"}
                    </dt>
                    <dd className="font-display text-lg font-bold text-[#115E59]">
                      {formatINR(approvingClaim.amount)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#0F766E]">UTR / Ref</dt>
                    <dd className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-[#1C1917]">
                      {approvingClaim.utrRef || "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#0F766E]">
                      {lang === "hinglish" ? "Claim time" : "Claim time"}
                    </dt>
                    <dd className="font-medium text-[#1C1917]">
                      {formatClaimTimeIST(approvingClaim.createdAt)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 py-2.5 text-[11px] leading-relaxed text-[#78350F]">
                <p className="font-semibold">
                  {lang === "hinglish"
                    ? "Apne UPI/bank app me ye UTR aur amount match karke hi approve karein."
                    : "Match this exact UTR and amount in your UPI/bank app before approving."}
                </p>
                <p className="mt-1 text-[#92400E]">
                  {lang === "hinglish"
                    ? "Tip: Portal ke UPI button se payment note me student naam + seat pehle se jata hai, taaki bank history me pehchan aasaan ho."
                    : "Tip: The portal UPI button automatically puts student name + seat in the payment note for easy bank history matching."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(["UPI", "Cash"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setClaimMethod(m)}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold transition ${
                      claimMethod === m
                        ? "border-teal-700 bg-[#EEF6F4] text-[#115E59]"
                        : "border-[#D6CFC2] bg-white text-[#44403C]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.fees.noteLabel}
                </label>
                <input
                  type="text"
                  value={claimNote}
                  onChange={(e) => setClaimNote(e.target.value)}
                  placeholder={t.fees.notePlaceholder}
                  className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700"
                />
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setApprovingClaim(null)}
                  className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] text-xs font-semibold text-[#44403C]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApproveClaim?.(
                      approvingClaim,
                      claimMethod,
                      claimNote.trim() || undefined
                    );
                    setApprovingClaim(null);
                  }}
                  className="min-h-[42px] flex-1 rounded-xl bg-teal-700 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  {t.fees.claimApprove}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Reject Claim Modal */}
      <Modal
        open={rejectingClaim !== null}
        onClose={() => setRejectingClaim(null)}
        title={t.fees.claimRejectTitle}
        subtitle={
          rejectingClaim
            ? `${rejectingClaim.studentName} · ${formatINR(rejectingClaim.amount)}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {rejectingClaim && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.fees.claimRejectReasonLabel}
              </label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t.fees.claimRejectReasonPlaceholder}
                maxLength={140}
                className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700"
              />
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRejectingClaim(null)}
                className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] text-xs font-semibold text-[#44403C]"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onRejectClaim?.(rejectingClaim, rejectReason.trim());
                  setRejectingClaim(null);
                }}
                className="min-h-[42px] flex-1 rounded-xl bg-rose-700 text-xs font-semibold text-white hover:bg-rose-800"
              >
                {t.fees.claimReject}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Receipt Modal */}
      <ReceiptModal
        receipt={receiptViewData}
        onClose={() => setSelectedPayment(null)}
        whatsappUrl={receiptWhatsAppUrl}
      />

      {/* WhatsApp Reminder Preview Modal */}
      <WhatsAppPreviewModal
        student={waPreviewStudent}
        settings={settings}
        onClose={() => setWaPreviewStudent(null)}
      />
    </div>
  );
}
