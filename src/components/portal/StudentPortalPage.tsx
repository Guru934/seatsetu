"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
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
import { formatStudentSeatLabel, getShiftLabel, getShiftTimeRange } from "@/lib/seat-utils";
import { loadState } from "@/lib/store";
import { StudentPortalData } from "@/lib/types";

interface StudentPortalPageProps {
  token: string;
}

export function StudentPortalPage({ token }: StudentPortalPageProps) {
  const { lang } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StudentPortalData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);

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
      if (token.startsWith("demo-token-")) {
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

        setData({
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
            monthlyFee: student.monthlyFee,
            feeDueDate: student.feeDueDate,
            joinDate: student.joinDate,
          },
          payments: myPayments.map((p) => ({
            id: p.id,
            amount: p.amount,
            paidDate: p.paidDate,
            monthLabel: p.monthLabel,
            method: p.method,
          })),
          studyStats: {
            todayMinutes: stats.todayMinutes,
            weekMinutes: stats.weekMinutes,
            monthMinutes: stats.monthMinutes,
            streakDays: stats.streakDays,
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
        });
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
        setData(payload);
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
  }, [token]);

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
  const upiPayUrl = data.upiId.trim()
    ? `upi://pay?${new URLSearchParams({
        pa: data.upiId.trim(),
        pn: data.libraryName,
        am: String(data.student.monthlyFee),
        cu: "INR",
        tn: `Library Fee - ${data.student.name}`.slice(0, 60),
      }).toString()}`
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

        {/* Fee due & UPI pay */}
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
                {lang === "hinglish" ? "Agla Fee Due" : "Next Fee Due"}
              </p>
              <p className="font-display mt-0.5 text-2xl font-semibold text-[#1C1917]">
                {formatINR(data.student.monthlyFee)}
              </p>
              <p className="mt-0.5 text-xs text-[#44403C]">
                {formatDateFull(data.student.feeDueDate)}
              </p>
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
                  ? `UPI se ${formatINR(data.student.monthlyFee)} pay karein`
                  : `Pay ${formatINR(data.student.monthlyFee)} via UPI`}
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
          {data.upiId && (
            <p className="mt-2 text-[11px] text-[#57534E]">
              UPI ID: <code className="font-semibold text-[#1C1917]">{data.upiId}</code>
            </p>
          )}
        </div>

        {/* Study Hours & Streak */}
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5">
          <div className="flex items-center gap-2">
            <IconClock className="h-4.5 w-4.5 text-teal-700" />
            <h2 className="text-sm font-semibold text-[#1C1917]">
              {lang === "hinglish" ? "Study Hours & Streak" : "Study Hours & Streak"}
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
        </div>

        {/* Receipt / Payment History */}
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">
            {lang === "hinglish" ? "Payment Receipts" : "Payment History"}
          </h2>
          {data.payments.length === 0 ? (
            <p className="mt-2 text-xs text-[#57534E]">
              {lang === "hinglish" ? "Abhi koi payment record nahi hai." : "No payment receipts yet."}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#E7E2D9]">
              {data.payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-semibold text-[#1C1917]">{p.monthLabel}</p>
                    <p className="text-[#57534E]">
                      {formatDateShort(p.paidDate)} · {p.method}
                    </p>
                  </div>
                  <span className="font-semibold text-[#065F46]">
                    {formatINR(p.amount)}
                  </span>
                </div>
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
              {lang === "hinglish" ? "Abhi koi attendance record nahi hai." : "No attendance sessions recorded yet."}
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
    </div>
  );
}
