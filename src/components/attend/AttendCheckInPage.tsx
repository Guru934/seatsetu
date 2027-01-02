"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { FeedbackFooter } from "@/components/FeedbackFooter";
import { IconAlert, IconCheck, IconClock } from "@/components/Icons";
import {
  ATTEND_DEDUPE_WINDOW_MS,
  RememberedAttendDevice,
  clearRememberedAttendDevice,
  computeStudentStudyStats,
  evaluateShiftTimingFlag,
  formatStudyDuration,
  getDemoStaticAttendanceCode,
  getFirstName,
  getISTDateISO,
  loadRememberedAttendDevice,
  saveRememberedAttendDevice,
} from "@/lib/attendance";
import { DEMO_JOIN_CODE } from "@/lib/join-utils";
import { formatLocation, formatStudentSeatLabel } from "@/lib/seat-utils";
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

interface StudentStatus {
  studentName: string;
  seatLabel: string;
  isInsideNow: boolean;
  todayMinutes: number;
  weekMinutes: number;
  streakDays: number;
  portalToken?: string | null;
}

interface CheckResult {
  action: "check_in" | "check_out";
  deduplicated?: boolean;
  libraryName: string;
  studentName: string;
  studentPhone?: string;
  seatLabel: string;
  todayMinutes: number;
  weekMinutes: number;
  streakDays: number;
  portalToken?: string | null;
  flagged?: boolean;
  flagReason?: string | null;
}

export function AttendCheckInPage({ joinCode }: AttendCheckInPageProps) {
  const { t, lang } = useLanguage();
  const searchParams = useSearchParams();
  const staticCode = searchParams.get("c")?.trim() || "";
  const portalTokenParam = searchParams.get("p")?.trim() || "";
  const isDemoCode = joinCode.toLowerCase() === DEMO_JOIN_CODE;

  const [loading, setLoading] = useState(true);
  const [qrMeta, setQrMeta] = useState<QrMeta | null>(null);
  const [remembered, setRemembered] = useState<RememberedAttendDevice | null>(
    null
  );
  const [statusLoading, setStatusLoading] = useState(false);
  const [studentStatus, setStudentStatus] = useState<StudentStatus | null>(null);
  const [useManualPhone, setUseManualPhone] = useState(false);
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);

  const fetchStudentStatus = useCallback(
    async (target: { phone?: string; portalToken?: string }) => {
      setStatusLoading(true);
      setError(null);
      try {
        if (isDemoCode) {
          const state = loadState();
          const cleanPhone = (target.phone || "").replace(/\D/g, "").slice(-10);
          const student = state.students.find((s) =>
            target.portalToken
              ? s.portalToken === target.portalToken
              : s.phone.replace(/\D/g, "").slice(-10) === cleanPhone
          );
          if (!student) {
            clearRememberedAttendDevice(joinCode);
            setRemembered(null);
            setStudentStatus(null);
            setUseManualPhone(true);
            return;
          }
          const studentShift = state.settings.shifts.find(
            (sh) => sh.id === student.shift
          );
          const stats = computeStudentStudyStats(
            student.id,
            state.attendance ?? [],
            undefined,
            studentShift
          );
          const nextStatus: StudentStatus = {
            studentName: student.name,
            seatLabel: formatStudentSeatLabel(
              state.settings,
              student.blockId,
              student.seatNumber
            ),
            isInsideNow: stats.isInsideNow,
            todayMinutes: stats.todayMinutes,
            weekMinutes: stats.weekMinutes,
            streakDays: stats.streakDays,
            // Match live security: never expose portalToken on phone-only lookup
            portalToken: target.portalToken ? student.portalToken : null,
          };
          setStudentStatus(nextStatus);
          setRemembered({
            phone: student.phone.replace(/\D/g, "").slice(-10),
            name: student.name,
            portalToken: target.portalToken ? student.portalToken : null,
            savedAt: new Date().toISOString(),
          });
          return;
        }

        const qs = new URLSearchParams({
          code: joinCode,
          c: staticCode,
        });
        if (target.portalToken) {
          qs.set("p", target.portalToken);
        } else if (target.phone) {
          qs.set("phone", target.phone);
        }
        const res = await fetch(`/api/attendance/status?${qs.toString()}`);
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          if (res.status === 404 && data?.error === "student_not_found") {
            clearRememberedAttendDevice(joinCode);
            setRemembered(null);
            setStudentStatus(null);
            setUseManualPhone(true);
          }
          return;
        }
        setStudentStatus({
          studentName: data.studentName,
          seatLabel: data.seatLabel,
          isInsideNow: Boolean(data.isInsideNow),
          todayMinutes: Number(data.todayMinutes || 0),
          weekMinutes: Number(data.weekMinutes || 0),
          streakDays: Number(data.streakDays || 0),
          portalToken: data.portalToken ?? null,
        });
      } catch {
        // Keep remembered name/button usable even if status prefetch hits a blip
      } finally {
        setStatusLoading(false);
      }
    },
    [isDemoCode, joinCode, staticCode]
  );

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
          setLoading(false);
          return;
        }
        setQrMeta({
          valid: true,
          libraryName: state.settings.libraryName,
          area: state.settings.area,
          city: state.settings.city || "Patna",
        });
        setLoading(false);

        const saved = portalTokenParam
          ? null
          : loadRememberedAttendDevice(joinCode);
        if (portalTokenParam) {
          await fetchStudentStatus({ portalToken: portalTokenParam });
        } else if (saved) {
          setRemembered(saved);
          await fetchStudentStatus({ phone: saved.phone });
        }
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
        if (data.valid) {
          const saved = portalTokenParam
            ? null
            : loadRememberedAttendDevice(joinCode);
          if (portalTokenParam) {
            await fetchStudentStatus({ portalToken: portalTokenParam });
          } else if (saved) {
            setRemembered(saved);
            await fetchStudentStatus({ phone: saved.phone });
          }
        }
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
  }, [joinCode, staticCode, isDemoCode, portalTokenParam, fetchStudentStatus]);

  async function runCheck(params: { phone?: string; portalToken?: string }) {
    if (submitting) return;
    setError(null);
    const cleanPhone = (params.phone || "").replace(/\D/g, "").slice(-10);
    if (!params.portalToken && cleanPhone.length !== 10) {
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
          params.portalToken
            ? s.portalToken === params.portalToken
            : s.phone.replace(/\D/g, "").slice(-10) === cleanPhone
        );
        if (!student) {
          setError(
            lang === "hinglish"
              ? "Is number se koi active student nahi mila. Owner se check karayein."
              : "No active student found with this number. Please check with the library owner."
          );
          if (remembered && !useManualPhone) {
            clearRememberedAttendDevice(joinCode);
            setRemembered(null);
            setStudentStatus(null);
            setUseManualPhone(true);
          }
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
        const lastClosedRow = todayRows
          .filter((r) => Boolean(r.checkOut))
          .sort(
            (a, b) =>
              new Date(b.checkOut as string).getTime() -
              new Date(a.checkOut as string).getTime()
          )[0];

        const shiftCfg = state.settings.shifts.find(
          (sh) => sh.id === student.shift
        );
        const shiftFlag = evaluateShiftTimingFlag(
          shiftCfg?.startTime,
          shiftCfg?.endTime,
          now
        );

        let action: "check_in" | "check_out" = "check_in";
        let deduplicated = false;
        let flagged = shiftFlag.flagged;
        let flagReason = shiftFlag.flagReason;

        if (openIdx >= 0) {
          const elapsedMs =
            now.getTime() - new Date(existing[openIdx].checkIn).getTime();
          if (elapsedMs >= 0 && elapsedMs < ATTEND_DEDUPE_WINDOW_MS) {
            // Double-tap within 1 min of check-in: ignore duplicate
            action = "check_in";
            deduplicated = true;
            flagged = Boolean(existing[openIdx].flagged);
            flagReason = existing[openIdx].flagReason ?? null;
          } else {
            action = "check_out";
            flagged = Boolean(existing[openIdx].flagged) || shiftFlag.flagged;
            flagReason = existing[openIdx].flagReason || shiftFlag.flagReason;
            existing[openIdx] = {
              ...existing[openIdx],
              checkOut: nowIso,
              flagged,
              flagReason,
            };
          }
        } else {
          const sinceLastCheckoutMs = lastClosedRow?.checkOut
            ? now.getTime() - new Date(lastClosedRow.checkOut).getTime()
            : Infinity;

          if (
            sinceLastCheckoutMs >= 0 &&
            sinceLastCheckoutMs < ATTEND_DEDUPE_WINDOW_MS &&
            lastClosedRow
          ) {
            // Double-tap within 1 min of check-out: ignore duplicate
            action = "check_out";
            deduplicated = true;
            flagged = Boolean(lastClosedRow.flagged);
            flagReason = lastClosedRow.flagReason ?? null;
          } else {
            // Allow multiple sessions per day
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
        }

        if (!deduplicated) {
          saveState({ ...state, attendance: existing });
        }

        const demoPortalToken = params.portalToken ? student.portalToken : null;
        const studentPhone = student.phone.replace(/\D/g, "").slice(-10);
        saveRememberedAttendDevice(joinCode, {
          phone: studentPhone,
          name: student.name,
          portalToken: demoPortalToken,
        });
        setRemembered({
          phone: studentPhone,
          name: student.name,
          portalToken: demoPortalToken,
          savedAt: nowIso,
        });
        setUseManualPhone(false);

        const studentShift = state.settings.shifts.find(
          (sh) => sh.id === student.shift
        );
        const stats = computeStudentStudyStats(
          student.id,
          existing,
          undefined,
          studentShift
        );
        const seatLabel = formatStudentSeatLabel(
          state.settings,
          student.blockId,
          student.seatNumber
        );
        setStudentStatus({
          studentName: student.name,
          seatLabel,
          isInsideNow: stats.isInsideNow,
          todayMinutes: stats.todayMinutes,
          weekMinutes: stats.weekMinutes,
          streakDays: stats.streakDays,
          portalToken: demoPortalToken,
        });
        setResult({
          action,
          deduplicated,
          libraryName: state.settings.libraryName,
          studentName: student.name,
          studentPhone,
          seatLabel,
          todayMinutes: stats.todayMinutes,
          weekMinutes: stats.weekMinutes,
          streakDays: stats.streakDays,
          portalToken: demoPortalToken,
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
          portalToken: params.portalToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (res.status === 429 || data?.error === "rate_limited") {
          setError(
            lang === "hinglish"
              ? "Bahut zyada koshish ho gayi. Kripya kuch minute baad dobara try karein."
              : "Too many attempts. Please wait a few minutes and try again."
          );
        } else if (data?.error === "code_replaced") {
          setError(
            lang === "hinglish"
              ? "Ye QR code badal diya gaya hai. Library me laga naya poster scan karein."
              : "This QR code has been replaced. Please scan the updated poster at the library."
          );
        } else if (data?.error === "student_not_found") {
          setError(
            lang === "hinglish"
              ? "Is number se koi active student nahi mila. Library owner se sampark karein."
              : "No active student found with this mobile number. Please check with the library owner."
          );
          if (remembered && !useManualPhone) {
            clearRememberedAttendDevice(joinCode);
            setRemembered(null);
            setStudentStatus(null);
            setUseManualPhone(true);
          }
        } else {
          setError(
            lang === "hinglish"
              ? "Attendance mark nahi ho payi. Dobara koshish karein."
              : "Could not mark attendance. Please try again."
          );
        }
        return;
      }

      const checkRes = data as CheckResult;
      const savedPhone = (checkRes.studentPhone || cleanPhone)
        .replace(/\D/g, "")
        .slice(-10);
      if (savedPhone.length === 10 && checkRes.studentName) {
        saveRememberedAttendDevice(joinCode, {
          phone: savedPhone,
          name: checkRes.studentName,
          portalToken: checkRes.portalToken ?? null,
        });
        setRemembered({
          phone: savedPhone,
          name: checkRes.studentName,
          portalToken: checkRes.portalToken ?? null,
          savedAt: new Date().toISOString(),
        });
        setUseManualPhone(false);
      }
      setStudentStatus({
        studentName: checkRes.studentName,
        seatLabel: checkRes.seatLabel,
        isInsideNow: checkRes.action === "check_in",
        todayMinutes: checkRes.todayMinutes,
        weekMinutes: checkRes.weekMinutes,
        streakDays: checkRes.streakDays,
        portalToken: checkRes.portalToken ?? null,
      });
      setResult(checkRes);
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

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    runCheck({
      phone: phone.replace(/\D/g, "").slice(-10),
      portalToken: useManualPhone ? undefined : portalTokenParam || undefined,
    });
  }

  function handleChangeNumber() {
    clearRememberedAttendDevice(joinCode);
    setRemembered(null);
    setStudentStatus(null);
    setUseManualPhone(true);
    setPhone("");
    setError(null);
    setResult(null);
  }

  const showQuickTap =
    !useManualPhone && Boolean(remembered || (portalTokenParam && studentStatus));
  const quickName = studentStatus?.studentName || remembered?.name || "";
  const firstName = getFirstName(quickName);
  const isInside = Boolean(studentStatus?.isInsideNow);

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
          {isDemoCode && !loading && (
            <p className="mb-4 rounded-lg bg-[#FEF6E4] px-2.5 py-1.5 text-[11px] font-medium text-[#92400E]">
              {t.joinRequests.publicDemoNotice}
            </p>
          )}
          {loading ? (
            <div className="py-10 text-center">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
              <p className="mt-3 text-xs font-medium text-[#57534E]">
                {lang === "hinglish"
                  ? "QR check ho raha hai..."
                  : "Verifying QR code..."}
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

              {result.deduplicated && (
                <p className="mt-3 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 py-2 text-[11px] font-medium text-[#134E4A]">
                  {result.action === "check_in"
                    ? lang === "hinglish"
                      ? "Abhi-abhi check-in hua hai — thodi der (1 min) baad check-out karein."
                      : "You just checked in — please wait a moment (1 min) before checking out."
                    : lang === "hinglish"
                    ? "Abhi-abhi check-out hua hai — thodi der (1 min) baad dobara check-in karein."
                    : "You just checked out — please wait a moment (1 min) before checking in again."}
                </p>
              )}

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
                  setError(null);
                }}
                className="mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#D6CFC2] text-xs font-semibold text-[#44403C]"
              >
                {lang === "hinglish" ? "Wapas jayein" : "Done"}
              </button>
            </div>
          ) : showQuickTap ? (
            <div className="py-1 text-center">
              <div className="flex items-center justify-center gap-1.5 text-teal-800">
                <IconClock className="h-4 w-4" />
                <span className="text-[11px] font-semibold uppercase tracking-wide">
                  {qrMeta.libraryName}
                </span>
              </div>
              <h1 className="font-display mt-3 text-2xl font-semibold text-[#1C1917]">
                {lang === "hinglish"
                  ? `Namaste ${firstName || quickName} ji`
                  : `Hi ${quickName}`}
              </h1>
              <p className="mt-1 text-xs text-[#57534E]">
                {studentStatus?.seatLabel
                  ? `Seat ${studentStatus.seatLabel} · `
                  : ""}
                {statusLoading
                  ? lang === "hinglish"
                    ? "Status check ho raha hai..."
                    : "Checking status..."
                  : isInside
                  ? lang === "hinglish"
                    ? "Aap abhi library ke andar hain"
                    : "You are currently checked in"
                  : lang === "hinglish"
                  ? "Ek tap me check-in karein"
                  : "Tap once to check in"}
              </p>

              {studentStatus && (
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                      {lang === "hinglish" ? "Aaj" : "Today"}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#1C1917]">
                      {formatStudyDuration(studentStatus.todayMinutes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                      {lang === "hinglish" ? "7 Din" : "7 Days"}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-teal-800">
                      {formatStudyDuration(studentStatus.weekMinutes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                      Streak
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#92400E]">
                      {studentStatus.streakDays}d
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <p className="mt-4 rounded-xl border border-rose-200 bg-[#FDF0F2] px-3 py-2.5 text-xs font-medium text-[#881337]">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={submitting || statusLoading}
                onClick={() =>
                  runCheck({
                    phone: remembered?.phone,
                    portalToken: remembered?.phone
                      ? undefined
                      : portalTokenParam || undefined,
                  })
                }
                className={`mt-5 flex min-h-[58px] w-full items-center justify-center rounded-2xl px-5 text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60 ${
                  isInside
                    ? "bg-[#92400E] hover:bg-[#78350F]"
                    : "bg-teal-700 hover:bg-teal-800"
                }`}
              >
                {submitting
                  ? lang === "hinglish"
                    ? "Mark ho raha hai..."
                    : "Marking..."
                  : isInside
                  ? lang === "hinglish"
                    ? "Check-Out Karein"
                    : "Check Out"
                  : lang === "hinglish"
                  ? "Check-In Karein"
                  : "Check In"}
              </button>

              {studentStatus?.portalToken && (
                <Link
                  href={`/me/${encodeURIComponent(studentStatus.portalToken)}`}
                  className="mt-3 block text-xs font-medium text-teal-800 hover:underline"
                >
                  {lang === "hinglish"
                    ? "Student Portal kholein"
                    : "Open Student Portal"}
                </Link>
              )}

              <button
                type="button"
                onClick={handleChangeNumber}
                className="mt-4 inline-flex items-center justify-center text-xs font-medium text-[#57534E] underline decoration-[#D6CFC2] underline-offset-4 hover:text-[#1C1917]"
              >
                {lang === "hinglish" ? "Number badlein" : "Change number"}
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
                {formatLocation(qrMeta.area, qrMeta.city)}
              </p>

              <p className="mt-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#44403C]">
                {lang === "hinglish"
                  ? "Sirf pehli baar number daalein — ye phone aapko yaad rakhega. Agli baar seedha ek tap me Check-In / Check-Out hoga."
                  : "Enter your number just once — this phone will remember you for one-tap Check-In / Check-Out next time."}
              </p>

              <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#44403C]">
                    Registered Mobile Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                    placeholder="98765 43210"
                    className="min-h-[48px] w-full rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] px-4 text-base font-medium tracking-wider outline-none focus:border-teal-700 focus:bg-white focus:ring-2 focus:ring-teal-700/15"
                  />
                  <p className="mt-1 text-[11px] text-[#57534E]">
                    {lang === "hinglish"
                      ? "Din me dobara aane par bhi check-in kar sakte hain — saare sessions ke study hours judenge."
                      : "You can check in again after checking out — all sessions add up to your daily study hours."}
                  </p>
                </div>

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

        <FeedbackFooter compact subject="SeatSetu Attendance Feedback" />

        <p className="text-center text-[11px] text-[#78716C]">
          Powered by <span className="font-semibold text-[#57534E]">SeatSetu</span>
        </p>
      </div>
    </div>
  );
}
