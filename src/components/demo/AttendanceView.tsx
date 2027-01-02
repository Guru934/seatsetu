"use client";

import React, { useMemo, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { HelpHint } from "@/components/HelpHint";
import {
  IconCheck,
  IconClock,
  IconQrCode,
  IconSearch,
  IconSparkle,
  IconUsers,
  IconWhatsApp,
} from "@/components/Icons";
import {
  buildWeeklyReportWhatsAppUrl,
  computeSessionMinutes,
  computeStudentStudyStats,
  formatStudyDuration,
  formatTimeIST,
  getISTDateISO,
  resolveEffectiveCheckOut,
  WEEKDAY_NAMES,
} from "@/lib/attendance";
import { formatDateFull } from "@/lib/date";
import { formatStudentSeatLabel, getShiftLabel } from "@/lib/seat-utils";
import { AppState, AttendanceRecord, Student } from "@/lib/types";
import { AttendanceQrCard } from "./AttendanceQrCard";

type AttendanceSubTab = "today" | "manual" | "hours" | "qr";

interface AttendanceViewProps {
  state: AppState;
  libraryId?: string;
  isDemo?: boolean;
  onCheckIn: (student: Student, source?: "manual" | "kiosk") => void;
  onCheckOut: (record: AttendanceRecord) => void;
}

export function AttendanceView({
  state,
  libraryId,
  isDemo = false,
  onCheckIn,
  onCheckOut,
}: AttendanceViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students } = state;
  const attendance = useMemo(() => state.attendance ?? [], [state.attendance]);

  const [subTab, setSubTab] = useState<AttendanceSubTab>("today");
  const [query, setQuery] = useState("");
  const todayISO = getISTDateISO();

  const shiftById = useMemo(
    () => new Map(settings.shifts.map((sh) => [sh.id, sh])),
    [settings.shifts]
  );

  const statsByStudent = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeStudentStudyStats>>();
    for (const s of students) {
      map.set(
        s.id,
        computeStudentStudyStats(
          s.id,
          attendance,
          undefined,
          shiftById.get(s.shift)
        )
      );
    }
    return map;
  }, [students, attendance, shiftById]);

  const insideNowList = useMemo(() => {
    return students
      .map((student) => ({
        student,
        stats: statsByStudent.get(student.id)!,
      }))
      .filter((item) => item.stats?.isInsideNow && item.stats.activeSession)
      .sort((a, b) =>
        (b.stats.activeSession?.checkIn ?? "").localeCompare(
          a.stats.activeSession?.checkIn ?? ""
        )
      );
  }, [students, statsByStudent]);

  const todaySessions = useMemo(() => {
    const studentMap = new Map(students.map((s) => [s.id, s]));
    return attendance
      .filter((r) => r.attendanceDate === todayISO && studentMap.has(r.studentId))
      .map((r) => ({ record: r, student: studentMap.get(r.studentId)! }))
      .sort((a, b) => b.record.checkIn.localeCompare(a.record.checkIn));
  }, [attendance, students, todayISO]);

  const presentTodayCount = useMemo(() => {
    return students.filter((s) => statsByStudent.get(s.id)?.attendedToday).length;
  }, [students, statsByStudent]);

  const absentStudents = useMemo(() => {
    return students.filter((s) => !statsByStudent.get(s.id)?.attendedToday);
  }, [students, statsByStudent]);

  const avgTodayMinutes = useMemo(() => {
    if (presentTodayCount === 0) return 0;
    const total = students.reduce(
      (sum, s) => sum + (statsByStudent.get(s.id)?.todayMinutes ?? 0),
      0
    );
    return Math.round(total / presentTodayCount);
  }, [students, statsByStudent, presentTodayCount]);

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const seatLabel = formatStudentSeatLabel(
        settings,
        s.blockId,
        s.seatNumber
      ).toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        seatLabel.includes(q)
      );
    });
  }, [students, settings, query]);

  const rankedByHours = useMemo(() => {
    return [...students]
      .map((student) => ({
        student,
        stats: statsByStudent.get(student.id)!,
      }))
      .sort(
        (a, b) =>
          b.stats.weekMinutes - a.stats.weekMinutes ||
          b.stats.streakDays - a.stats.streakDays
      );
  }, [students, statsByStudent]);

  const reportDayLabel = WEEKDAY_NAMES[lang][settings.reportDay ?? 0];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.attendance.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {t.attendance.subtitle(formatDateFull(todayISO))}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSubTab("qr")}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          <IconQrCode className="h-4 w-4" />
          {t.attendance.showQrBtn}
        </button>
      </div>

      {/* Optional attendance info strip */}
      <HelpHint
        hintKey="attendance_qr"
        title={lang === "hinglish" ? "QR Attendance kaise kaam karta hai" : "How QR Attendance works"}
        text={
          lang === "hinglish"
            ? "Ek static QR poster print karke gate par lagayein. Students phone se scan karke check-in/out karte hain (bilkul optional). Study hours & streak unke portal par auto update hote hain."
            : "Print one static QR poster for your entrance. Students scan to check in/out (optional). Study hours and streaks update automatically on their personal portal."
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-4">
          <div className="flex items-center justify-between text-[#134E4A]">
            <span className="text-xs font-semibold">{t.attendance.statInside}</span>
            <IconUsers className="h-4 w-4 text-teal-700" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-[#115E59]">
            {insideNowList.length}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-[#EFFAF5] p-4">
          <div className="flex items-center justify-between text-[#065F46]">
            <span className="text-xs font-semibold">{t.attendance.statPresent}</span>
            <IconCheck className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-[#065F46]">
            {presentTodayCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between text-[#57534E]">
            <span className="text-xs font-semibold">{t.attendance.statAbsent}</span>
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-[#1C1917]">
            {absentStudents.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between text-[#57534E]">
            <span className="text-xs font-semibold">{t.attendance.statAvgHours}</span>
            <IconClock className="h-4 w-4 text-[#78716C]" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-teal-800">
            {formatStudyDuration(avgTodayMinutes)}
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E7E2D9] bg-white p-2">
        {(
          [
            { id: "today", label: t.attendance.tabToday },
            { id: "manual", label: t.attendance.tabManual },
            { id: "hours", label: t.attendance.tabHours },
            { id: "qr", label: t.attendance.tabQr },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`min-h-[38px] flex-1 rounded-xl px-3 text-xs font-semibold transition sm:flex-none sm:px-4 ${
              subTab === item.id
                ? "bg-teal-700 text-white"
                : "text-[#44403C] hover:bg-[#F4EFE6]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB: TODAY & LIVE */}
      {subTab === "today" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5 lg:col-span-6">
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.attendance.insideNowTitle(insideNowList.length)}
            </h2>
            {insideNowList.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[#D6CFC2] bg-[#FAF7F2] px-4 py-8 text-center text-xs text-[#57534E]">
                {t.attendance.noOneInside}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#E7E2D9]">
                {insideNowList.map(({ student, stats }) => {
                  const session = stats.activeSession!;
                  const seatLabel = formatStudentSeatLabel(
                    settings,
                    student.blockId,
                    student.seatNumber,
                    true,
                    true
                  );
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1C1917]">
                          {student.name}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          {t.common.seat} {seatLabel} · In {formatTimeIST(session.checkIn)} ·{" "}
                          <span className="font-semibold text-teal-800">
                            {formatStudyDuration(
                              computeSessionMinutes(
                                session,
                                undefined,
                                shiftById.get(student.shift)
                              )
                            )}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCheckOut(session)}
                        className="min-h-[36px] shrink-0 rounded-xl border border-rose-200 bg-[#FDF0F2] px-3 text-xs font-semibold text-[#881337] transition hover:bg-rose-100"
                      >
                        {t.attendance.checkOutBtn}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5 lg:col-span-6">
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.attendance.todayLogTitle(todaySessions.length)}
            </h2>
            {todaySessions.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[#D6CFC2] bg-[#FAF7F2] px-4 py-8 text-center text-xs text-[#57534E]">
                {t.attendance.noTodayRecords}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#E7E2D9]">
                {todaySessions.slice(0, 15).map(({ record, student }) => {
                  const studentShift = shiftById.get(student.shift);
                  const resolved = resolveEffectiveCheckOut(record, studentShift);
                  return (
                  <div
                    key={record.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-semibold text-[#1C1917]">
                          {student.name}
                        </p>
                        {record.flagged && (
                          <span
                            title={record.flagReason ?? t.attendance.flaggedBadge}
                            className="rounded-full bg-[#FEF6E4] px-1.5 py-[1px] text-[10px] font-semibold text-[#92400E]"
                          >
                            {t.attendance.flaggedBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-[#57534E]">
                        {formatTimeIST(record.checkIn)} –{" "}
                        {resolved.checkOut
                          ? `${formatTimeIST(resolved.checkOut)}${resolved.isAutoCheckedOut ? " (Auto)" : ""}`
                          : t.attendance.stillInside}{" "}
                        · <span className="uppercase">{record.source}</span>
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#EEF6F4] px-2.5 py-0.5 font-semibold text-[#115E59]">
                      {formatStudyDuration(
                        computeSessionMinutes(record, undefined, studentShift)
                      )}
                    </span>
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Absent Today */}
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5 lg:col-span-12">
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.attendance.absentTitle(absentStudents.length)}
            </h2>
            {absentStudents.length === 0 ? (
              <p className="mt-2 text-xs text-[#065F46]">
                {t.attendance.everyonePresent}
              </p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {absentStudents.slice(0, 12).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1C1917]">
                        {s.name}
                      </p>
                      <p className="text-[#57534E]">
                        {formatStudentSeatLabel(settings, s.blockId, s.seatNumber)} ·{" "}
                        {getShiftLabel(settings, s.shift)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCheckIn(s, "manual")}
                      className="min-h-[32px] shrink-0 rounded-lg bg-teal-700 px-2.5 font-semibold text-white hover:bg-teal-800"
                    >
                      {t.attendance.markInBtn}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: MANUAL MARK */}
      {subTab === "manual" && (
        <div className="space-y-4 rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.attendance.manualTitle}
            </h2>
            <p className="text-xs text-[#57534E]">{t.attendance.manualSub}</p>
          </div>
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.attendance.searchPlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] pl-9 pr-3 text-sm outline-none focus:border-teal-700 focus:bg-white"
            />
          </div>
          <div className="divide-y divide-[#E7E2D9]">
            {filteredStudents.map((s) => {
              const stats = statsByStudent.get(s.id)!;
              const seatLabel = formatStudentSeatLabel(
                settings,
                s.blockId,
                s.seatNumber,
                true,
                true
              );
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#1C1917]">
                        {s.name}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          stats.isInsideNow
                            ? "bg-[#EFFAF5] text-[#065F46]"
                            : stats.attendedToday
                            ? "bg-[#EEF6F4] text-[#115E59]"
                            : "bg-[#F4EFE6] text-[#57534E]"
                        }`}
                      >
                        {stats.isInsideNow
                          ? t.attendance.badgeInside
                          : stats.attendedToday
                          ? t.attendance.badgeDone
                          : t.attendance.badgeAbsent}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E]">
                      {t.common.seat} {seatLabel} · {getShiftLabel(settings, s.shift)} ·{" "}
                      {t.attendance.todayShort}: {formatStudyDuration(stats.todayMinutes)}
                    </p>
                  </div>
                  {stats.isInsideNow && stats.activeSession ? (
                    <button
                      type="button"
                      onClick={() => onCheckOut(stats.activeSession!)}
                      className="min-h-[38px] rounded-xl border border-rose-200 bg-[#FDF0F2] px-3.5 text-xs font-semibold text-[#881337] hover:bg-rose-100"
                    >
                      {t.attendance.checkOutBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onCheckIn(s, "manual")}
                      className="min-h-[38px] rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      {t.attendance.checkInBtn}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: HOURS & STREAKS + WEEKLY WHATSAPP REPORT */}
      {subTab === "hours" && (
        <div className="space-y-4 rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {t.attendance.hoursTitle}
              </h2>
              <p className="text-xs text-[#57534E]">{t.attendance.hoursSub}</p>
            </div>
            <span className="rounded-full border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-1 text-[11px] font-semibold text-[#44403C]">
              {t.attendance.reportDayLabel}: {reportDayLabel}
            </span>
          </div>

          <div className="divide-y divide-[#E7E2D9]">
            {rankedByHours.map(({ student, stats }) => {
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
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#1C1917]">
                        {student.name}
                      </p>
                      <span className="rounded-md border border-[#E7E2D9] bg-[#FAF7F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#44403C]">
                        {t.common.seat} {seatLabel}
                      </span>
                      {stats.streakDays > 0 && (
                        <span className="rounded-full bg-[#FEF6E4] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                          {t.attendance.streakBadge(stats.streakDays)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#57534E]">
                      {t.attendance.todayShort}:{" "}
                      <strong className="text-[#1C1917]">
                        {formatStudyDuration(stats.todayMinutes)}
                      </strong>{" "}
                      · {t.attendance.weekShort}:{" "}
                      <strong className="text-teal-800">
                        {formatStudyDuration(stats.weekMinutes)}
                      </strong>{" "}
                      · {t.attendance.monthShort}:{" "}
                      <strong className="text-[#1C1917]">
                        {formatStudyDuration(stats.monthMinutes)}
                      </strong>
                    </p>
                  </div>
                  <a
                    href={buildWeeklyReportWhatsAppUrl(
                      student,
                      stats,
                      settings,
                      lang
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-[#EFFAF5] px-3 text-xs font-semibold text-[#065F46] transition hover:bg-emerald-100"
                  >
                    <IconWhatsApp className="h-3.5 w-3.5" />
                    {t.attendance.sendReportWa}
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: ENTRANCE QR POSTER */}
      {subTab === "qr" && (
        <AttendanceQrCard
          settings={settings}
          libraryId={libraryId}
          isDemo={isDemo}
        />
      )}
    </div>
  );
}
