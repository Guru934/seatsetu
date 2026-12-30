"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import { ReceiptModal, ReceiptViewData } from "@/components/ReceiptModal";
import {
  IconAlert,
  IconCheck,
  IconClock,
  IconPhone,
  IconWallet,
} from "@/components/Icons";
import {
  computeSessionMinutes,
  computeStudentStudyStats,
  formatStudyDuration,
  formatTimeIST,
} from "@/lib/attendance";
import {
  daysUntil,
  formatDateFull,
  formatDateShort,
  formatDueBadge,
  formatINR,
} from "@/lib/date";
import { GoalTrackerCard } from "@/components/portal/GoalTrackerCard";
import { getStreakMotivation } from "@/lib/goals";
import { formatClaimTimeIST, getStudentBalanceSummary } from "@/lib/payments";
import {
  formatStudentSeatLabel,
  getShiftLabel,
  getShiftTimeRange,
} from "@/lib/seat-utils";
import { generateId, loadState, saveState } from "@/lib/store";
import { StudentPortalData } from "@/lib/types";

interface StudentPortalPageProps {
  token: string;
}

export function StudentPortalPage({ token }: StudentPortalPageProps) {
  const { t, lang } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StudentPortalData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);

  // Payment claim modal state
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [claimAmount, setClaimAmount] = useState("");
  const [claimUtr, setClaimUtr] = useState("");
  const [claimNote, setClaimNote] = useState("");
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Receipt modal state
  const [selectedReceipt, setSelectedReceipt] =
    useState<StudentPortalData["payments"][number] | null>(null);

  const isDemoToken = token.startsWith("demo-token-");

  useEffect(() => {
    try {
      if (localStorage.getItem("seatsetu_portal_a2hs_dismissed") === "1") {
        setHintDismissed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (isDemoToken) {
        const state = loadState();
        const student = state.students.find((s) => s.portalToken === token);
        if (!active) return;
        if (!student) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        const attendance = state.attendance ?? [];
        const stats = computeStudentStudyStats(student.id, attendance);
        const myAtt = attendance
          .filter((r) => r.studentId === student.id)
          .sort((a, b) => b.checkIn.localeCompare(a.checkIn))
          .slice(0, 14);

        const myPayments = state.payments
          .filter((p) => p.studentId === student.id)
          .sort((a, b) => b.paidDate.localeCompare(a.paidDate));

        const myClaims = (state.paymentClaims ?? [])
          .filter((c) => c.studentId === student.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        const bal = getStudentBalanceSummary(student);

        const payload: StudentPortalData = {
          libraryName: state.settings.libraryName,
          area: state.settings.area,
          city: state.settings.city || "Patna",
          ownerPhone: state.settings.ownerPhone,
          upiId: state.settings.upiId,
          student: {
            name: student.name,
            seatLabel: formatStudentSeatLabel(
              state.settings,
              student.blockId,
              student.seatNumber,
              true,
              true
            ),
            shiftName: getShiftLabel(state.settings, student.shift),
            shiftTiming: getShiftTimeRange(state.settings, student.shift),
            examTarget: student.examTarget,
            examName: student.examName,
            examDate: student.examDate,
            dailyGoalMinutes: student.dailyGoalMinutes,
            monthlyFee: bal.monthlyFee,
            feeDueDate: student.feeDueDate,
            joinDate: student.joinDate,
            paidTowardsDue: bal.paidTowardsDue,
            discountAmount: bal.discountAmount,
            discountReason: bal.discountReason,
            balanceDue: bal.balanceDue,
          },
          payments: myPayments.map((p) => ({
            id: p.id,
            receiptNo: p.receiptNo,
            amount: p.amount,
            paidDate: p.paidDate,
            monthLabel: p.monthLabel,
            method: p.method,
            note: p.note,
            dueDateSnapshot: p.dueDateSnapshot,
            discountAmount: p.discountAmount,
            isPartial: p.isPartial,
            utrRef: p.utrRef,
          })),
          claims: myClaims.map((c) => ({
            id: c.id,
            amount: c.amount,
            utrRef: c.utrRef,
            note: c.note,
            status: c.status,
            rejectReason: c.rejectReason,
            paymentId: c.paymentId,
            createdAt: c.createdAt,
            decidedAt: c.decidedAt,
          })),
          studyStats: {
            todayMinutes: stats.todayMinutes,
            weekMinutes: stats.weekMinutes,
            monthMinutes: stats.monthMinutes,
            streakDays: stats.streakDays,
            attendedToday: stats.attendedToday,
            isInsideNow: stats.isInsideNow,
            activeCheckIn: stats.activeSession?.checkIn ?? null,
          },
          recentAttendance: myAtt.map((r) => ({
            id: r.id,
            date: r.attendanceDate,
            checkIn: r.checkIn,
            checkOut: r.checkOut,
            durationMinutes: computeSessionMinutes(r),
            source: r.source,
          })),
        };
        setData(payload);
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`/api/portal/${encodeURIComponent(token)}`);
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const payload = (await res.json()) as StudentPortalData;
        setData({
          ...payload,
          claims: Array.isArray(payload.claims) ? payload.claims : [],
        });
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token, isDemoToken]);

  // Auto-open receipt modal if ?receipt=<id> query param is present
  useEffect(() => {
    if (!data || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const receiptId = params.get("receipt");
    if (!receiptId) return;
    const found = data.payments.find(
      (p) => p.id === receiptId || p.receiptNo === receiptId
    );
    if (found) setSelectedReceipt(found);
  }, [data]);

  async function handleSubmitClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;

    const amount = Math.round(Number(claimAmount));
    if (!Number.isFinite(amount) || amount <= 0) {
      setClaimError(
        lang === "hinglish"
          ? "₹0 se zyada valid amount daalein."
          : "Please enter a valid amount greater than ₹0."
      );
      return;
    }

    const existingPending = data.claims.find((c) => c.status === "pending");
    if (existingPending) {
      setClaimError(
        lang === "hinglish"
          ? "Aapka ek payment claim pehle se pending hai."
          : "You already have a pending payment claim."
      );
      return;
    }

    setClaimSubmitting(true);
    setClaimError(null);

    if (isDemoToken) {
      const state = loadState();
      const student = state.students.find((s) => s.portalToken === token);
      if (!student) {
        setClaimSubmitting(false);
        setClaimError("Student not found.");
        return;
      }
      const newClaim = {
        id: generateId("claim"),
        studentId: student.id,
        studentName: student.name,
        seatLabel: data.student.seatLabel,
        shift: student.shift,
        amount,
        utrRef: claimUtr.trim() || undefined,
        note: claimNote.trim() || undefined,
        status: "pending" as const,
        createdAt: new Date().toISOString(),
      };
      saveState({
        ...state,
        paymentClaims: [newClaim, ...(state.paymentClaims ?? [])],
      });
      setData((prev) =>
        prev ? { ...prev, claims: [newClaim, ...prev.claims] } : prev
      );
      setClaimSubmitting(false);
      setClaimModalOpen(false);
      return;
    }

    try {
      const res = await fetch(
        `/api/portal/${encodeURIComponent(token)}/claim`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount,
            utrRef: claimUtr.trim() || undefined,
            note: claimNote.trim() || undefined,
          }),
        }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        claim?: StudentPortalData["claims"][number];
      };
      if (res.status === 409 && json.claim) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                claims: [
                  json.claim!,
                  ...prev.claims.filter((c) => c.id !== json.claim!.id),
                ],
              }
            : prev
        );
        setClaimModalOpen(false);
        return;
      }
      if (!res.ok || !json.claim) {
        setClaimError(
          lang === "hinglish"
            ? "Claim submit nahi ho saka. Dobara try karein."
            : "Could not submit claim. Please try again."
        );
        return;
      }
      setData((prev) =>
        prev ? { ...prev, claims: [json.claim!, ...prev.claims] } : prev
      );
      setClaimModalOpen(false);
    } catch {
      setClaimError(
        lang === "hinglish"
          ? "Network error. Dobara try karein."
          : "Network error. Please try again."
      );
    } finally {
      setClaimSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
        <div className="h-7 w-7 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] px-4 py-10 text-[#1C1917]">
        <div className="mx-auto max-w-md space-y-4">
          <div className="flex items-center justify-between">
            <Link href="/">
              <Logo compact />
            </Link>
            <LanguageToggle compact />
          </div>
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF0F2] text-rose-700">
              <IconAlert className="h-6 w-6" />
            </div>
            <h1 className="font-display mt-3 text-xl font-semibold">
              {lang === "hinglish"
                ? "Portal link valid nahi hai"
                : "Portal Link Not Found"}
            </h1>
            <p className="mt-2 text-sm text-[#57534E]">
              {lang === "hinglish"
                ? "Ye link expire ya reset ho chuka ho sakta hai. Library owner se naya link maangein."
                : "This link may have been reset or removed. Please ask your library owner for a fresh link."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const dueDiff = daysUntil(data.student.feeDueDate);
  const payableAmount =
    data.student.balanceDue > 0
      ? data.student.balanceDue
      : data.student.monthlyFee;
  const hasPartialOrDiscount =
    data.student.paidTowardsDue > 0 || data.student.discountAmount > 0;
  const upiPayUrl = data.upiId.trim()
    ? `upi://pay?${new URLSearchParams({
        pa: data.upiId.trim(),
        pn: data.libraryName,
        am: String(payableAmount),
        cu: "INR",
        tn: `Library Fee - ${data.student.name}`.slice(0, 60),
      }).toString()}`
    : null;

  const pendingClaim = data.claims.find((c) => c.status === "pending");
  const latestRejectedClaim = !pendingClaim
    ? data.claims.find((c) => c.status === "rejected")
    : undefined;

  const receiptViewData: ReceiptViewData | null = selectedReceipt
    ? {
        libraryName: data.libraryName,
        libraryArea: [data.area, data.city].filter(Boolean).join(", "),
        receiptNo:
          selectedReceipt.receiptNo ||
          selectedReceipt.id.slice(0, 8).toUpperCase(),
        studentName: data.student.name,
        seatShiftLabel: `${data.student.seatLabel} · ${data.student.shiftName}`,
        amount: selectedReceipt.amount,
        paidDate: selectedReceipt.paidDate,
        periodLabel: selectedReceipt.dueDateSnapshot
          ? `${selectedReceipt.monthLabel} (${t.fees.duePrefix} ${formatDateShort(
              selectedReceipt.dueDateSnapshot
            )})`
          : selectedReceipt.monthLabel,
        method: selectedReceipt.method,
        isPartial: selectedReceipt.isPartial,
        discountAmount: selectedReceipt.discountAmount,
        utrRef: selectedReceipt.utrRef,
        note: selectedReceipt.note,
      }
    : null;

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 text-[#1C1917] sm:py-10">
      <div className="mx-auto max-w-lg space-y-4">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <Logo compact />
          </div>
          <LanguageToggle compact />
        </div>

        {/* Add to Home Screen hint */}
        {!hintDismissed && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] px-4 py-3 text-xs text-[#134E4A]">
            <div>
              <p className="font-semibold">
                {lang === "hinglish"
                  ? "Apne phone ki Home Screen par add karein"
                  : "Add this portal to your Home Screen"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#0F766E]">
                {lang === "hinglish"
                  ? "Browser menu (⋮ ya Share button) → 'Add to Home screen' — seat, fee aur study hours ek tap me khulenge."
                  : "Open browser menu (⋮ or Share) → 'Add to Home screen' for one-tap access to seat, fee & study hours."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setHintDismissed(true);
                try {
                  localStorage.setItem("seatsetu_portal_a2hs_dismissed", "1");
                } catch {
                  // ignore
                }
              }}
              aria-label="Dismiss"
              className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#115E59] hover:bg-white/60"
            >
              {lang === "hinglish" ? "OK" : "Got it"}
            </button>
          </div>
        )}

        {/* Hero identity card */}
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5 shadow-[0_6px_24px_rgba(28,25,23,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                {data.libraryName}
              </p>
              <h1 className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
                {data.student.name}
              </h1>
              <p className="text-xs text-[#57534E]">
                {data.area}, {data.city}
              </p>
            </div>
            {data.studyStats.isInsideNow && (
              <span className="shrink-0 rounded-full bg-[#EFFAF5] px-2.5 py-1 text-[11px] font-semibold text-[#065F46]">
                {lang === "hinglish" ? "Inside Now" : "Checked In"}
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3 text-xs">
            <div>
              <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                {lang === "hinglish" ? "Seat & Table" : "Seat & Table"}
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#1C1917]">
                {data.student.seatLabel}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                {lang === "hinglish" ? "Shift" : "Shift"}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">
                {data.student.shiftName}
              </p>
              <p className="text-[11px] text-[#57534E]">
                {data.student.shiftTiming}
              </p>
            </div>
          </div>
        </div>

        {/* Fee due, balance breakdown, UPI pay & claim verify */}
        <div
          className={`rounded-2xl border p-5 ${
            dueDiff < 0
              ? "border-rose-200 bg-[#FDF0F2]"
              : dueDiff <= 3
              ? "border-[#F3DFB6] bg-[#FEF6E4]"
              : "border-[#E7E2D9] bg-white"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#57534E]">
                {hasPartialOrDiscount
                  ? lang === "hinglish"
                    ? "Bacha hua Balance"
                    : "Remaining Balance Due"
                  : lang === "hinglish"
                  ? "Agla Fee Due"
                  : "Next Fee Due"}
              </p>
              <p className="font-display mt-0.5 text-2xl font-semibold text-[#1C1917]">
                {formatINR(payableAmount)}
              </p>
              <p className="mt-0.5 text-xs text-[#44403C]">
                {formatDateFull(data.student.feeDueDate)}
              </p>
              {hasPartialOrDiscount && (
                <p className="mt-1 text-[11px] text-[#57534E]">
                  Fee {formatINR(data.student.monthlyFee)}
                  {data.student.paidTowardsDue > 0
                    ? ` · ${t.fees.paidSoFar} ${formatINR(
                        data.student.paidTowardsDue
                      )}`
                    : ""}
                  {data.student.discountAmount > 0
                    ? ` · Discount ${formatINR(data.student.discountAmount)}${
                        data.student.discountReason
                          ? ` (${data.student.discountReason})`
                          : ""
                      }`
                    : ""}
                </p>
              )}
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                dueDiff < 0
                  ? "bg-rose-200/70 text-[#881337]"
                  : dueDiff <= 3
                  ? "bg-amber-200/70 text-[#92400E]"
                  : "bg-[#EFFAF5] text-[#065F46]"
              }`}
            >
              {formatDueBadge(data.student.feeDueDate, lang)}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {upiPayUrl && (
              <a
                href={upiPayUrl}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                <IconWallet className="h-4 w-4" />
                {lang === "hinglish"
                  ? `UPI se ${formatINR(payableAmount)} pay karein`
                  : `Pay ${formatINR(payableAmount)} via UPI`}
              </a>
            )}
            {data.ownerPhone && (
              <a
                href={`tel:+91${data.ownerPhone.replace(/\D/g, "").slice(-10)}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#1C1917]"
              >
                <IconPhone className="h-4 w-4" />
                {lang === "hinglish" ? "Call Owner" : "Call Owner"}
              </a>
            )}
          </div>

          {/* Pending Claim Status OR "I have paid" button */}
          <div className="mt-3">
            {pendingClaim ? (
              <div className="rounded-xl border border-[#F3DFB6] bg-white p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[#78350F]">
                    {lang === "hinglish"
                      ? "Payment verification pending"
                      : "Payment Claim Pending Verification"}
                  </p>
                  <span className="rounded-full bg-[#FEF6E4] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                    {formatINR(pendingClaim.amount)}
                  </span>
                </div>
                <p className="mt-1 text-[#57534E]">
                  {lang === "hinglish"
                    ? "Owner apne UPI/bank app me check karke approve karenge. Tab receipt yahan dikhegi."
                    : "Your owner will verify this in their UPI/bank app and approve it. Your receipt will appear here once approved."}
                </p>
                <p className="mt-1 text-[11px] text-[#78716C]">
                  {pendingClaim.utrRef
                    ? `UTR: ${pendingClaim.utrRef} · `
                    : ""}
                  {formatClaimTimeIST(pendingClaim.createdAt)}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setClaimAmount(String(payableAmount));
                  setClaimUtr("");
                  setClaimNote("");
                  setClaimError(null);
                  setClaimModalOpen(true);
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-teal-700 bg-white px-4 text-xs font-semibold text-teal-800 transition hover:bg-[#EEF6F4]"
              >
                <IconCheck className="h-4 w-4" />
                {lang === "hinglish" ? "Maine pay kar diya" : "I have paid"}
              </button>
            )}

            {latestRejectedClaim && (
              <div className="mt-2 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs text-[#881337]">
                <p className="font-semibold">
                  {lang === "hinglish"
                    ? `Pichhla claim (${formatINR(latestRejectedClaim.amount)}) reject hua`
                    : `Previous claim (${formatINR(latestRejectedClaim.amount)}) was rejected`}
                </p>
                {latestRejectedClaim.rejectReason && (
                  <p className="mt-0.5 text-[11px]">
                    {latestRejectedClaim.rejectReason}
                  </p>
                )}
              </div>
            )}
          </div>

          {data.upiId && (
            <p className="mt-2.5 text-[11px] text-[#57534E]">
              UPI ID:{" "}
              <code className="font-semibold text-[#1C1917]">{data.upiId}</code>
            </p>
          )}
        </div>

        {/* Study Hours & Streak */}
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5">
          <div className="flex items-center gap-2">
            <IconClock className="h-4.5 w-4.5 text-teal-700" />
            <h2 className="text-sm font-semibold text-[#1C1917]">
              Study Hours &amp; Streak
            </h2>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            <div className="rounded-xl bg-[#FAF7F2] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                {lang === "hinglish" ? "Aaj" : "Today"}
              </p>
              <p className="mt-1 text-sm font-bold text-[#1C1917]">
                {formatStudyDuration(data.studyStats.todayMinutes)}
              </p>
            </div>
            <div className="rounded-xl bg-[#EEF6F4] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[#134E4A]">
                {lang === "hinglish" ? "7 Din" : "Week"}
              </p>
              <p className="mt-1 text-sm font-bold text-teal-800">
                {formatStudyDuration(data.studyStats.weekMinutes)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                {lang === "hinglish" ? "Mahina" : "Month"}
              </p>
              <p className="mt-1 text-sm font-bold text-[#1C1917]">
                {formatStudyDuration(data.studyStats.monthMinutes)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FEF6E4] p-2.5">
              <p className="text-[10px] font-semibold uppercase text-[#92400E]">
                Streak
              </p>
              <p className="mt-1 text-sm font-bold text-[#78350F]">
                {data.studyStats.streakDays}d
              </p>
            </div>
          </div>

          {(() => {
            const attendedToday =
              data.studyStats.attendedToday ?? data.studyStats.todayMinutes > 0;
            const motivation = getStreakMotivation({
              studentName: data.student.name,
              streakDays: data.studyStats.streakDays,
              attendedToday,
              lang,
            });
            return (
              <div
                className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                  motivation.tone === "milestone"
                    ? "border-amber-200 bg-[#FEF6E4] text-[#78350F]"
                    : motivation.tone === "progress"
                    ? "border-emerald-200 bg-[#EFFAF5] text-[#065F46]"
                    : "border-[#E7E2D9] bg-[#FAF7F2] text-[#44403C]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="font-bold">{motivation.title}</p>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold">
                    {motivation.badge}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed opacity-90">
                  {motivation.message}
                </p>
              </div>
            );
          })()}
        </div>

        {/* Exam Countdown & Daily Study Goal Tracker */}
        <GoalTrackerCard
          token={token}
          isDemo={isDemoToken}
          examTarget={data.student.examTarget}
          examName={data.student.examName}
          examDate={data.student.examDate}
          dailyGoalMinutes={data.student.dailyGoalMinutes}
          todayMinutes={data.studyStats.todayMinutes}
          onUpdated={(next) => {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    student: {
                      ...prev.student,
                      examName: next.examName,
                      examDate: next.examDate,
                      dailyGoalMinutes: next.dailyGoalMinutes,
                    },
                  }
                : prev
            );
          }}
          onSaveDemo={(next) => {
            const state = loadState();
            saveState({
              ...state,
              students: state.students.map((s) =>
                s.portalToken === token
                  ? {
                      ...s,
                      examName: next.examName,
                      examDate: next.examDate,
                      dailyGoalMinutes: next.dailyGoalMinutes,
                    }
                  : s
              ),
            });
          }}
        />

        {/* Receipt / Payment History */}
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">
            {lang === "hinglish" ? "Payment Receipts" : "Payment Receipts"}
          </h2>
          {data.payments.length === 0 ? (
            <p className="mt-2 text-xs text-[#57534E]">
              {lang === "hinglish"
                ? "Abhi koi payment record nahi hai."
                : "No payment receipts yet."}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#E7E2D9]">
              {data.payments.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedReceipt(p)}
                  className="flex w-full items-center justify-between gap-2 py-2.5 text-left text-xs transition hover:bg-[#FAF7F2] first:pt-0 last:pb-0"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-semibold text-[#1C1917]">
                        {p.monthLabel}
                      </p>
                      {p.receiptNo && (
                        <span className="rounded bg-[#EEF6F4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#115E59]">
                          {p.receiptNo}
                        </span>
                      )}
                      {p.isPartial && (
                        <span className="rounded bg-[#FEF6E4] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                          {t.fees.receiptPartialBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[#57534E]">
                      {formatDateShort(p.paidDate)} · {p.method}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="block font-semibold text-[#065F46]">
                      {formatINR(p.amount)}
                    </span>
                    <span className="text-[10px] font-semibold text-teal-800 underline">
                      {t.fees.receiptBtn}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Attendance */}
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">
            {lang === "hinglish" ? "Recent Attendance" : "Recent Attendance"}
          </h2>
          {data.recentAttendance.length === 0 ? (
            <p className="mt-2 text-xs text-[#57534E]">
              {lang === "hinglish"
                ? "Abhi koi attendance record nahi hai."
                : "No attendance sessions recorded yet."}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#E7E2D9]">
              {data.recentAttendance.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-medium text-[#1C1917]">
                      {formatDateShort(a.date)}
                    </p>
                    <p className="text-[#57534E]">
                      {formatTimeIST(a.checkIn)} –{" "}
                      {a.checkOut
                        ? formatTimeIST(a.checkOut)
                        : lang === "hinglish"
                        ? "Andar"
                        : "Active"}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#EEF6F4] px-2 py-0.5 font-semibold text-[#115E59]">
                    {formatStudyDuration(a.durationMinutes)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Submit Payment Claim Modal */}
      <Modal
        open={claimModalOpen}
        onClose={() => setClaimModalOpen(false)}
        title={
          lang === "hinglish"
            ? "Payment Confirm Bhejein"
            : "Submit Payment Claim"
        }
        subtitle={
          lang === "hinglish"
            ? "Owner verify karke approve karenge — uske baad fee paid hogi aur receipt banegi."
            : "Your owner verifies this in their UPI/bank app before marking the fee paid."
        }
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSubmitClaim} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {lang === "hinglish" ? "Amount paid (₹)" : "Amount paid (₹)"}
            </label>
            <input
              type="number"
              min={1}
              required
              inputMode="numeric"
              value={claimAmount}
              onChange={(e) => setClaimAmount(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm font-semibold outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {lang === "hinglish"
                ? "UTR / Reference number (optional par helpful)"
                : "UTR / Reference number (optional, recommended)"}
            </label>
            <input
              type="text"
              value={claimUtr}
              onChange={(e) => setClaimUtr(e.target.value)}
              placeholder={
                lang === "hinglish"
                  ? "e.g. 436512349876"
                  : "e.g. 12-digit UPI UTR"
              }
              maxLength={64}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 font-mono text-xs outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {lang === "hinglish" ? "Note (optional)" : "Note (optional)"}
            </label>
            <input
              type="text"
              value={claimNote}
              onChange={(e) => setClaimNote(e.target.value)}
              placeholder={
                lang === "hinglish"
                  ? "e.g. PhonePe se bheja"
                  : "e.g. Paid via Google Pay"
              }
              maxLength={200}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700"
            />
          </div>
          {claimError && (
            <p className="text-xs font-medium text-rose-700">{claimError}</p>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setClaimModalOpen(false)}
              className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] text-xs font-semibold text-[#44403C]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={claimSubmitting}
              className="min-h-[42px] flex-1 rounded-xl bg-teal-700 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            >
              {claimSubmitting
                ? "..."
                : lang === "hinglish"
                ? "Claim Bhejein"
                : "Submit Claim"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Receipt Modal */}
      <ReceiptModal
        receipt={receiptViewData}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
}
