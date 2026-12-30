"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert, IconCheck, IconClock } from "@/components/Icons";
import {
  computeStudentStudyStats,
  evaluateShiftTimingFlag,
  formatStudyDuration,
  getDemoStaticAttendanceCode,
  getISTDateISO,
} from "@/lib/attendance";
import { DEMO_JOIN_CODE } from "@/lib/join-utils";
import { formatStudentSeatLabel } from "@/lib/seat-utils";
import { generateId, loadState, saveState } from "@/lib/store";
import { AttendanceRecord } from "@/lib/types";

interface AttendCheckInPageProps {
  joinCode: string;
}

interface QrMeta {
  valid: boolean;
  libraryName?: string;
  area?: string;
  city?: string;
  error?: string;
}

interface CheckResult {
  action: "check_in" | "check_out";
  libraryName: string;
  studentName: string;
  seatLabel: string;
  todayMinutes: number;
  weekMinutes: number;
  streakDays: number;
  portalToken?: string | null;
  flagged?: boolean;
  flagReason?: string | null;
}

export function AttendCheckInPage({ joinCode }: AttendCheckInPageProps) {
  const { lang } = useLanguage();
  const searchParams = useSearchParams();
  const staticCode = searchParams.get("c")?.trim() || "";
  const portalTokenParam = searchParams.get("p")?.trim() || "";
  const isDemoCode = joinCode.toLowerCase() === DEMO_JOIN_CODE;

  const [loading, setLoading] = useState(true);
  const [qrMeta, setQrMeta] = useState<QrMeta | null>(null);
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);

  useEffect(() => {
    let active = true;
    async function verify() {
      if (isDemoCode) {
        const state = loadState();
        const expected =
          state.settings.attendanceCode ||
          getDemoStaticAttendanceCode(DEMO_JOIN_CODE);
        if (!active) return;
        if (!staticCode || staticCode !== expected) {
          setQrMeta({ valid: false, error: "code_replaced" });
        } else {
          setQrMeta({
            valid: true,
            libraryName: state.settings.libraryName,
            area: state.settings.area,
            city: state.settings.city || "Patna",
          });
        }
        setLoading(false);
        return;
      }

      if (!staticCode) {
        setQrMeta({ valid: false, error: "invalid_qr" });
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(
          `/api/attendance/qr-info?code=${encodeURIComponent(joinCode)}&c=${encodeURIComponent(staticCode)}`
        );
        const data = (await res.json()) as QrMeta;
        if (!active) return;
        setQrMeta(data);
      } catch {
        if (!active) return;
        setQrMeta({ valid: false, error: "service_unavailable" });
      } finally {
        if (active) setLoading(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [joinCode, staticCode, isDemoCode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    if (!portalTokenParam && cleanPhone.length !== 10) {
      setError(
        lang === "hinglish"
          ? "Apna 10 digit mobile number daalein."
          : "Please enter a valid 10-digit mobile number."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (isDemoCode) {
        const state = loadState();
        const today = getISTDateISO();
        const now = new Date();
        const nowIso = now.toISOString();

        const student = state.students.find((s) =>
          portalTokenParam
            ? s.portalToken === portalTokenParam
            : s.phone.replace(/\D/g, "").slice(-10) === cleanPhone
        );
        if (!student) {
          setError(
            lang === "hinglish"
              ? "Is number se koi active student nahi mila. Owner se check karayein."
              : "No active student found with this number. Please check with the library owner."
          );
          return;
        }

        const existing = [...(state.attendance ?? [])];
        const todayRows = existing.filter(
          (r) => r.studentId === student.id && r.attendanceDate === today
        );
        const openIdx = existing.findIndex(
          (r) =>
            r.studentId === student.id &&
            r.attendanceDate === today &&
            !r.checkOut
        );
        const completedToday = todayRows.some((r) => Boolean(r.checkOut));
        const shiftCfg = state.settings.shifts.find((sh) => sh.id === student.shift);
        const shiftFlag = evaluateShiftTimingFlag(
          shiftCfg?.startTime,
          shiftCfg?.endTime,
          now
        );

        let action: "check_in" | "check_out" = "check_in";
        let flagged = shiftFlag.flagged;
        let flagReason = shiftFlag.flagReason;

        if (openIdx >= 0) {
          const elapsedMins =
            (now.getTime() - new Date(existing[openIdx].checkIn).getTime()) /
            60000;
          if (elapsedMins < 5) {
            setError(
              lang === "hinglish"
                ? "Abhi-abhi check-in hua hai. Check-out ke liye kam se kam 5 minute baad scan karein."
                : "You just checked in. Please wait at least 5 minutes before checking out."
            );
            return;
          }
          action = "check_out";
          flagged = Boolean(existing[openIdx].flagged) || shiftFlag.flagged;
          flagReason = existing[openIdx].flagReason || shiftFlag.flagReason;
          existing[openIdx] = {
            ...existing[openIdx],
            checkOut: nowIso,
            flagged,
            flagReason,
          };
        } else {
          if (completedToday) {
            setError(
              lang === "hinglish"
                ? "Aaj ka check-in aur check-out pehle hi ho chuka hai."
                : "You have already completed check-in and check-out for today."
            );
            return;
          }
          const rec: AttendanceRecord = {
            id: generateId("att"),
            studentId: student.id,
            attendanceDate: today,
            checkIn: nowIso,
            checkOut: null,
            source: "qr",
            flagged,
            flagReason,
          };
          existing.unshift(rec);
        }

        saveState({ ...state, attendance: existing });
        const stats = computeStudentStudyStats(student.id, existing);
        setResult({
          action,
          libraryName: state.settings.libraryName,
          studentName: student.name,
          seatLabel: formatStudentSeatLabel(
            state.settings,
            student.blockId,
            student.seatNumber
          ),
          todayMinutes: stats.todayMinutes,
          weekMinutes: stats.weekMinutes,
          streakDays: stats.streakDays,
          portalToken: student.portalToken,
          flagged,
          flagReason,
        });
        return;
      }

      const res = await fetch("/api/attendance/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: joinCode,
          attendanceCode: staticCode,
          phone: cleanPhone || undefined,
          portalToken: portalTokenParam || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data?.error === "code_replaced") {
          setError(
            lang === "hinglish"
              ? "Ye QR code badal diya gaya hai. Library me laga naya poster scan karein."
              : "This QR code has been replaced. Please scan the updated poster at the library."
          );
        } else if (data?.error === "too_soon_checkout") {
          setError(
            lang === "hinglish"
              ? "Abhi-abhi check-in hua hai. Check-out ke liye kam se kam 5 minute baad scan karein."
              : "You just checked in. Please wait at least 5 minutes before checking out."
          );
        } else if (data?.error === "already_checked_out") {
          setError(
            lang === "hinglish"
              ? "Aaj ka check-in aur check-out pehle hi ho chuka hai."
              : "You have already completed check-in and check-out for today."
          );
        } else if (data?.error === "student_not_found") {
          setError(
            lang === "hinglish"
              ? "Is number se koi active student nahi mila. Library owner se sampark karein."
              : "No active student found with this mobile number. Please check with the library owner."
          );
        } else {
          setError(
            lang === "hinglish"
              ? "Attendance mark nahi ho payi. Dobara koshish karein."
              : "Could not mark attendance. Please try again."
          );
        }
        return;
      }
      setResult(data as CheckResult);
    } catch {
      setError(
        lang === "hinglish"
          ? "Network error. Dobara try karein."
          : "Network error. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 text-[#1C1917] sm:py-10">
      <div className="mx-auto max-w-md space-y-5">
        <div className="flex items-center justify-between gap-2">
          <Link href="/">
            <Logo compact />
          </Link>
          <LanguageToggle compact />
        </div>

        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-6 shadow-[0_8px_28px_rgba(28,25,23,0.05)]">
          {loading ? (
            <div className="py-10 text-center">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
              <p className="mt-3 text-xs font-medium text-[#57534E]">
                {lang === "hinglish" ? "QR check ho raha hai..." : "Verifying QR code..."}
              </p>
            </div>
          ) : !qrMeta?.valid ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF0F2] text-rose-700">
                <IconAlert className="h-6 w-6" />
              </div>
              <h1 className="font-display mt-3 text-xl font-semibold text-[#1C1917]">
                {lang === "hinglish"
                  ? "QR Code Valid Nahi Hai"
                  : "QR Code Not Active"}
              </h1>
              <p className="mt-2 text-sm text-[#57534E]">
                {lang === "hinglish"
                  ? "Library owner ne attendance QR code regenerate kar diya hai. Kripya entrance par laga naya poster scan karein."
                  : "This attendance QR code has been replaced or is invalid. Please scan the updated poster at the library entrance."}
              </p>
            </div>
          ) : result ? (
            <div className="py-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFFAF5] text-[#065F46]">
                <IconCheck className="h-7 w-7" />
              </div>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[#065F46]">
                {result.action === "check_in"
                  ? lang === "hinglish"
                    ? "Check-In Ho Gaya!"
                    : "Checked In!"
                  : lang === "hinglish"
                  ? "Check-Out Ho Gaya!"
                  : "Checked Out!"}
              </p>
              <h1 className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
                {result.studentName}
              </h1>
              <p className="mt-0.5 text-xs text-[#57534E]">
                {result.libraryName} · Seat {result.seatLabel}
              </p>

              {result.flagged && (
                <div className="mt-4 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 py-2 text-left text-xs text-[#92400E]">
                  <p className="font-semibold">
                    {lang === "hinglish"
                      ? "Owner review ke liye mark kiya gaya"
                      : "Flagged for owner review"}
                  </p>
                  <p className="mt-0.5 text-[11px]">
                    {lang === "hinglish"
                      ? `Ye scan aapki shift timing ke bahar hai (${result.flagReason || "outside shift"}). Entry record ho gayi hai.`
                      : `This scan is outside your usual shift hours (${result.flagReason || "outside shift"}). Your entry has been saved.`}
                  </p>
                </div>
              )}

              <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                    {lang === "hinglish" ? "Aaj" : "Today"}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#1C1917]">
                    {formatStudyDuration(result.todayMinutes)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                    {lang === "hinglish" ? "7 Din" : "7 Days"}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-teal-800">
                    {formatStudyDuration(result.weekMinutes)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                    Streak
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#92400E]">
                    {result.streakDays}d
                  </p>
                </div>
              </div>

              <p className="mt-3 text-[11px] text-[#57534E]">
                {lang === "hinglish"
                  ? "Aapke study hours aur streak Student Portal par auto update ho gaye hain."
                  : "Your study hours and streak are auto-updated on your Student Portal."}
              </p>

              {result.portalToken && (
                <Link
                  href={`/me/${encodeURIComponent(result.portalToken)}`}
                  className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  {lang === "hinglish"
                    ? "Mera Student Portal Dekhein"
                    : "Open My Student Portal"}
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setPhone("");
                }}
                className="mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#D6CFC2] text-xs font-semibold text-[#44403C]"
              >
                {lang === "hinglish" ? "Wapas jayein" : "Done"}
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 text-teal-800">
                <IconClock className="h-5 w-5" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  {lang === "hinglish"
                    ? "Optional Attendance"
                    : "Optional Attendance"}
                </span>
              </div>
              <h1 className="font-display mt-2 text-2xl font-semibold text-[#1C1917]">
                {qrMeta.libraryName}
              </h1>
              <p className="mt-0.5 text-xs text-[#57534E]">
                {qrMeta.area}, {qrMeta.city}
              </p>

              <p className="mt-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#44403C]">
                {lang === "hinglish"
                  ? "Attendance optional hai — jo scan karega usi ke study hours aur streak apne Student Portal par auto update honge."
                  : "Attendance is optional — scan only if you want to track your own study hours and streak on your personal portal."}
              </p>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                {!portalTokenParam && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#44403C]">
                      {lang === "hinglish"
                        ? "Registered Mobile Number"
                        : "Registered Mobile Number"}
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                      placeholder="9835011201"
                      className="min-h-[48px] w-full rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] px-4 text-base font-medium tracking-wider outline-none focus:border-teal-700 focus:bg-white focus:ring-2 focus:ring-teal-700/15"
                    />
                    <p className="mt-1 text-[11px] text-[#57534E]">
                      {lang === "hinglish"
                        ? "Andar aane par Check-In hoga, nikalte waqt wapas scan karne par Check-Out."
                        : "Scan once to Check In. Scan again when leaving to Check Out."}
                    </p>
                  </div>
                )}

                {error && (
                  <p className="rounded-xl border border-rose-200 bg-[#FDF0F2] px-3 py-2.5 text-xs font-medium text-[#881337]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting
                    ? lang === "hinglish"
                      ? "Mark ho raha hai..."
                      : "Marking..."
                    : lang === "hinglish"
                    ? "Check-In / Check-Out Karein"
                    : "Check In / Check Out"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
