"use client";

import React, { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { WhatsAppPreviewModal } from "@/components/WhatsAppPreviewModal";
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconGrid,
  IconInbox,
  IconPlus,
  IconRupee,
  IconUsers,
  IconWhatsApp,
} from "@/components/Icons";
import {
  computeStudentStudyStats,
  formatStudyDuration,
} from "@/lib/attendance";
import {
  currentMonthPrefix,
  daysUntil,
  formatDateShort,
  formatDueBadge,
  formatINR,
} from "@/lib/date";
import {
  getEffectiveClaimStatus,
  getStudentBalanceSummary,
} from "@/lib/payments";
import { computeLibraryOccupancySummary } from "@/lib/seat-occupancy";
import {
  formatLocation,
  formatStudentSeatLabel,
  getShiftLabel,
  getShiftTimeRange,
} from "@/lib/seat-utils";
import { SubscriptionSummary } from "@/lib/subscription";
import { AppState, LibrarySettings, Student } from "@/lib/types";
import { AlertsCard } from "./AlertsCard";
import { NoticeBoardCard } from "./NoticeBoardCard";

interface DashboardViewProps {
  state: AppState;
  subscriptionSummary?: SubscriptionSummary | null;
  actorName?: string;
  isOwner?: boolean;
  canAdmission?: boolean;
  canFees?: boolean;
  canReports?: boolean;
  onNavigate: (
    tab:
      | "dashboard"
      | "seats"
      | "students"
      | "attendance"
      | "fees"
      | "waiting"
      | "requests"
      | "reports"
      | "settings"
  ) => void;
  onOpenAddStudent: () => void;
  onUpdateSettings?: (next: LibrarySettings, toastMessage?: string) => void;
}

export function DashboardView({
  state,
  subscriptionSummary,
  actorName,
  isOwner = true,
  canAdmission = true,
  canFees = true,
  canReports = true,
  onNavigate,
  onOpenAddStudent,
  onUpdateSettings,
}: DashboardViewProps) {
  const { t, lang } = useLanguage();
  const [waPreviewStudent, setWaPreviewStudent] = useState<Student | null>(null);
  const { settings, students, payments, waitingList } = state;
  const pendingJoinCount = canAdmission
    ? (state.joinRequests ?? []).filter((r) => r.status === "pending").length
    : 0;
  const pendingClaims = canFees
    ? (state.paymentClaims ?? []).filter(
        (c) => getEffectiveClaimStatus(c) === "pending"
      )
    : [];
  const pendingClaimsCount = pendingClaims.length;
  const pendingClaimsAmount = pendingClaims.reduce(
    (sum, c) => sum + (Number(c.amount) || 0),
    0
  );

  const occupancy = computeLibraryOccupancySummary(settings, students);
  const {
    totalSeats,
    disabledSeats,
    enabledSeats,
    occupiedSeats,
    freeSeats,
    halfSeats,
    anyShiftFreeSeats,
    occupancyPct,
  } = occupancy;

  const overdueStudents = students
    .filter((s) => daysUntil(s.feeDueDate) < 0)
    .sort((a, b) => daysUntil(a.feeDueDate) - daysUntil(b.feeDueDate));
  const overdueAmount = overdueStudents.reduce(
    (sum, s) => sum + getStudentBalanceSummary(s).balanceDue,
    0
  );
  const dueSoonCount = students.filter((s) => {
    const d = daysUntil(s.feeDueDate);
    return d >= 0 && d <= 1;
  }).length;
  // Upcoming due in next 7 days (excluding overdue so students never appear twice!)
  const upcomingDueThisWeek = students
    .filter((s) => {
      const d = daysUntil(s.feeDueDate);
      return d >= 0 && d <= 7;
    })
    .sort((a, b) => daysUntil(a.feeDueDate) - daysUntil(b.feeDueDate));
  const allDueThisWeekCount = overdueStudents.length + upcomingDueThisWeek.length;
  const allDueThisWeekAmount =
    overdueAmount +
    upcomingDueThisWeek.reduce(
      (sum, s) => sum + getStudentBalanceSummary(s).balanceDue,
      0
    );
  const overdueCount = overdueStudents.length;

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

  const greetingName =
    actorName?.trim().split(" ")[0] ||
    (isOwner ? settings.ownerName?.split(" ")[0] || "Owner" : "Staff");

  const attendanceRecords = state.attendance ?? [];
  const shiftById = new Map(settings.shifts.map((sh) => [sh.id, sh]));
  let insideNowCount = 0;
  let presentTodayCount = 0;
  let topStreak = 0;
  let totalTodayMinutes = 0;
  for (const s of students) {
    const st = computeStudentStudyStats(
      s.id,
      attendanceRecords,
      undefined,
      shiftById.get(s.shift)
    );
    if (st.isInsideNow) insideNowCount += 1;
    if (st.attendedToday) {
      presentTodayCount += 1;
      totalTodayMinutes += st.todayMinutes;
    }
    if (st.streakDays > topStreak) topStreak = st.streakDays;
  }
  const absentTodayCount = Math.max(0, students.length - presentTodayCount);
  const avgTodayMinutes =
    presentTodayCount > 0 ? Math.round(totalTodayMinutes / presentTodayCount) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.dashboard.greeting(greetingName)}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {settings.libraryName} · {formatLocation(settings.area, settings.city)}
          </p>
        </div>
        {canAdmission && (
          <button
            type="button"
            onClick={onOpenAddStudent}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <IconPlus className="h-4 w-4" />
            {t.dashboard.addStudent}
          </button>
        )}
      </div>

      {/* Prominent Top Action Banners (Join Requests & Payment Claims) */}
      {((canAdmission && pendingJoinCount > 0) ||
        (canFees && pendingClaimsCount > 0)) && (
        <div
          className={`grid gap-2.5 ${
            canAdmission &&
            pendingJoinCount > 0 &&
            canFees &&
            pendingClaimsCount > 0
              ? "sm:grid-cols-2"
              : "grid-cols-1"
          }`}
        >
          {canAdmission && pendingJoinCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate("requests")}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F3DFB6] bg-[#FEF6E4] px-4 py-3 text-left transition hover:border-[#E5C17B] active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#B45309] text-white">
                  <IconInbox className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#78350F]">
                    {t.joinRequests.dashboardJoinBanner(pendingJoinCount)}
                  </p>
                  <p className="text-xs text-[#92400E]">
                    {t.joinRequests.dashboardCardSub(pendingJoinCount)}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-[#B45309] px-3 py-1.5 text-xs font-semibold text-white">
                {t.joinRequests.dashboardBannerBtn}
                <IconArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          )}

          {canFees && pendingClaimsCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate("fees")}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] px-4 py-3 text-left transition hover:border-[#99C5C0] active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                  <IconRupee className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#134E4A]">
                    {t.joinRequests.dashboardClaimBanner(pendingClaimsCount)}
                  </p>
                  <p className="text-xs text-[#115E59]">
                    {canReports
                      ? lang === "hinglish"
                        ? `${formatINR(pendingClaimsAmount)} verify baki`
                        : `${formatINR(pendingClaimsAmount)} pending check`
                      : lang === "hinglish"
                      ? "Verify karna baki hai"
                      : "Pending verification"}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white">
                {t.joinRequests.dashboardBannerBtn}
                <IconArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          )}
        </div>
      )}

      {/* Owner Notice Board (compact) */}
      {isOwner && onUpdateSettings && (
        <NoticeBoardCard
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          compact
        />
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between text-[#57534E]">
            <span className="text-xs font-semibold">{t.dashboard.totalSeats}</span>
            <IconGrid className="h-4 w-4 text-[#78716C]" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-[#1C1917]">
            {totalSeats}
          </p>
          <p className="mt-1 text-xs text-[#57534E]">
            {settings.blocks.length}{" "}
            {settings.blocks.length === 1 ? t.common.block : t.common.blocks}
            {disabledSeats > 0 ? ` · ${disabledSeats} ${t.common.blocked}` : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between text-[#57534E]">
            <span className="text-xs font-semibold">{t.dashboard.occupied}</span>
            <IconUsers className="h-4 w-4 text-teal-700" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-teal-800">
            {occupiedSeats}
          </p>
          <p className="mt-1 text-xs text-[#57534E]">
            {t.dashboard.activeSeatsPct(occupancyPct)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between text-[#57534E]">
            <span className="text-xs font-semibold">{t.dashboard.freeSeats}</span>
            <IconCheck className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="font-display mt-2 text-2xl font-semibold text-[#065F46]">
            {freeSeats}
          </p>
          <p className="mt-1 text-xs text-[#57534E]">
            {halfSeats > 0
              ? lang === "hinglish"
                ? `${halfSeats} half-booked · ${anyShiftFreeSeats} ${anyShiftFreeSeats === 1 ? "seat" : "seats"} me shift free`
                : `${halfSeats} half-booked · ${anyShiftFreeSeats} ${anyShiftFreeSeats === 1 ? "seat" : "seats"} with open shift`
              : t.dashboard.completelyEmpty}
          </p>
        </div>

        {canFees && (
          <div className="rounded-2xl border border-[#F3DFB6] bg-[#FEF6E4] p-4">
            <div className="flex items-center justify-between text-[#92400E]">
              <span className="text-xs font-semibold">{t.dashboard.dueThisWeek}</span>
              <IconAlert className="h-4 w-4 text-[#B45309]" />
            </div>
            <p className="font-display mt-2 text-2xl font-semibold text-[#78350F]">
              {allDueThisWeekCount}
            </p>
            <p className="mt-1 text-xs text-[#92400E]">
              {canReports ? (
                <>
                  {formatINR(allDueThisWeekAmount)}
                  {overdueCount > 0 ? ` · ${t.dashboard.overdueCountSuffix(overdueCount)}` : ""}
                </>
              ) : overdueCount > 0 ? (
                t.dashboard.overdueCountSuffix(overdueCount)
              ) : lang === "hinglish" ? (
                "Is hafte due"
              ) : (
                "Due this week"
              )}
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-[#92400E]/80">
              {lang === "hinglish"
                ? "Overdue + agle 7 din me due"
                : "Overdue + next 7 days"}
            </p>
          </div>
        )}

        {canReports && (
          <div className="col-span-2 rounded-2xl border border-teal-800 bg-[#115E59] p-4 text-white lg:col-span-1">
            <div className="flex items-center justify-between text-teal-100">
              <span className="text-xs font-semibold">{t.dashboard.thisMonth}</span>
              <IconRupee className="h-4 w-4 text-teal-100" />
            </div>
            <p className="font-display mt-2 text-2xl font-semibold">
              {formatINR(thisMonthCollection)}
            </p>
            <p className="mt-1 text-xs text-teal-100">
              {t.dashboard.paymentsReceived(thisMonthPayments.length)}
            </p>
          </div>
        )}
      </div>

      {/* In-app Reminder Center (strictly permission-scoped; pending join/claims shown above) */}
      {(canFees || canAdmission) && (
        <AlertsCard
          pendingJoinCount={0}
          pendingClaimsCount={0}
          overdueCount={canFees ? overdueCount : 0}
          overdueAmount={canFees && canReports ? overdueAmount : 0}
          dueSoonCount={canFees ? dueSoonCount : 0}
          showAmount={canReports}
          subscriptionSummary={subscriptionSummary}
          onNavigate={onNavigate}
        />
      )}

      {/* Compact Today's Attendance Card */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[#1C1917]">
              {lang === "hinglish" ? "Aaj ki Attendance" : "Today's Attendance"}
            </h2>
            {topStreak > 0 && (
              <span className="rounded-full bg-[#FEF6E4] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                {lang === "hinglish"
                  ? `Top streak: ${topStreak} din`
                  : `Top streak: ${topStreak}d`}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#57534E]">
            {lang === "hinglish" ? (
              <>
                <strong className="text-[#065F46]">{presentTodayCount}</strong> haazir (
                <strong className="text-[#115E59]">{insideNowCount}</strong> andar) ·{" "}
                <strong className="text-[#1C1917]">{absentTodayCount}</strong> scan nahi kiya
              </>
            ) : (
              <>
                <strong className="text-[#065F46]">{presentTodayCount}</strong> present (
                <strong className="text-[#115E59]">{insideNowCount}</strong> inside) ·{" "}
                <strong className="text-[#1C1917]">{absentTodayCount}</strong> not scanned
              </>
            )}
            {" · "}
            avg{" "}
            <strong className="text-teal-800">
              {formatStudyDuration(avgTodayMinutes)}
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("attendance")}
          className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3.5 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
        >
          {lang === "hinglish" ? "Attendance Kholein" : "Open Attendance"}
          <IconArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Shift availability */}
      <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#1C1917]">
            {t.dashboard.shiftAvailability}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("seats")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline"
          >
            {t.dashboard.openSeatMap}
            <IconArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div
          className={`mt-3 grid gap-2.5 sm:gap-3.5 ${
            settings.shifts.length === 1
              ? "grid-cols-1"
              : settings.shifts.length === 2
              ? "grid-cols-2"
              : "grid-cols-1 sm:grid-cols-3"
          }`}
        >
          {occupancy.shifts.map((shiftRow) => {
            return (
              <button
                key={shiftRow.shiftId}
                type="button"
                onClick={() => onNavigate("seats")}
                className="flex items-center justify-between rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-4 py-3 text-left transition hover:border-[#99C5C0] hover:bg-[#EEF6F4] sm:flex-col sm:items-start"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    {shiftRow.shiftName}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {getShiftTimeRange(settings, shiftRow.shiftId)}
                  </p>
                </div>
                <div className="text-right sm:mt-2 sm:text-left">
                  <p className="text-sm font-semibold text-[#065F46]">
                    {shiftRow.freeSeats} {t.common.free}
                  </p>
                  <p className="text-[11px] text-[#57534E]">
                    {shiftRow.occupiedSeats}/{enabledSeats}{" "}
                    {lang === "hinglish" ? "bhari" : "used"} ·{" "}
                    {shiftRow.studentsCount}{" "}
                    {lang === "hinglish" ? "student" : "enrolled"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-[11px] text-[#57534E]">
          {lang === "hinglish"
            ? "Note: Full Day wale students dono shifts (Morning & Evening) me ginay jate hain."
            : "Note: Full Day students count in both Morning & Evening shifts."}
        </p>
      </div>

      {/* Overdue Alert Banner (strictly fees permission) */}
      {canFees && overdueStudents.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-[#FDF0F2] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2.5 sm:items-center">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <IconAlert className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#881337]">
                  {canReports
                    ? t.dashboard.overdueBannerTitle(
                        overdueStudents.length,
                        formatINR(overdueAmount)
                      )
                    : lang === "hinglish"
                    ? `${overdueStudents.length} student ki fees overdue hai`
                    : `${overdueStudents.length} ${overdueStudents.length === 1 ? "student" : "students"} overdue`}
                </h2>
                <p className="text-xs text-[#9F1239]">
                  {t.dashboard.overdueBannerSub}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("fees")}
              className="shrink-0 whitespace-nowrap pt-0.5 text-xs font-semibold text-[#881337] hover:underline sm:pt-0"
            >
              {t.dashboard.openFees} →
            </button>
          </div>

          <div className="mt-4 divide-y divide-rose-200/70">
            {overdueStudents.slice(0, 5).map((student) => {
              const bal = getStudentBalanceSummary(student);
              const seatLabel = formatStudentSeatLabel(
                settings,
                student.blockId,
                student.seatNumber,
                true,
                true
              );
              return (
                <div
                  key={student.id}
                  className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#4C0519]">
                        {student.name}
                      </p>
                      <span className="rounded-full bg-rose-200/70 px-2 py-0.5 text-[11px] font-semibold text-[#881337]">
                        {formatDueBadge(student.feeDueDate, lang)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#881337]">
                      {t.common.seat} {seatLabel} ·{" "}
                      {getShiftLabel(settings, student.shift)} ·{" "}
                      {formatINR(bal.balanceDue)} (
                      {formatDateShort(student.feeDueDate)})
                      {bal.hasPartialOrDiscount
                        ? ` · Fee ${formatINR(bal.monthlyFee)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWaPreviewStudent(student)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 text-xs font-semibold text-[#065F46] transition hover:bg-[#EFFAF5]"
                    >
                      <IconWhatsApp className="h-3.5 w-3.5" />
                      {t.dashboard.remind}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate("fees")}
                      className="min-h-[38px] rounded-xl bg-rose-700 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-800"
                    >
                      {lang === "hinglish" ? "Fees me pay" : "Open Fees"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Two-column lists (permission-scoped so attendance-only staff see zero financial/phone leaks) */}
      {(canFees || canReports || canAdmission) && (
      <div className="grid gap-5 lg:grid-cols-12">
        {canFees && (
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {lang === "hinglish" ? "Is hafte due (upcoming)" : "Upcoming due (next 7 days)"}
              </h2>
              <p className="text-xs text-[#57534E]">
                {t.dashboard.feesDueSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("fees")}
              className="text-xs font-semibold text-teal-800 hover:underline"
            >
              {t.dashboard.viewAll}
            </button>
          </div>

          {upcomingDueThisWeek.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-emerald-300 bg-[#EFFAF5] px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[#065F46]">
                {t.dashboard.allClearTitle}
              </p>
              <p className="mt-1 text-xs text-[#047857]">
                {t.dashboard.allClearSub}
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#E7E2D9]">
              {upcomingDueThisWeek.slice(0, 5).map((student) => {
                const diff = daysUntil(student.feeDueDate);
                const bal = getStudentBalanceSummary(student);
                const seatLabel = formatStudentSeatLabel(
                  settings,
                  student.blockId,
                  student.seatNumber,
                  true,
                  true
                );
                return (
                  <div
                    key={student.id}
                    className="flex flex-col gap-2.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#1C1917]">
                          {student.name}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            diff <= 3
                              ? "bg-[#FEF6E4] text-[#92400E]"
                              : "bg-[#F4EFE6] text-[#44403C]"
                          }`}
                        >
                          {formatDueBadge(student.feeDueDate, lang)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#57534E]">
                        {t.common.seat} {seatLabel} ·{" "}
                        {getShiftLabel(settings, student.shift)} ·{" "}
                        {student.examTarget} ·{" "}
                        <span className="font-semibold text-[#1C1917]">
                          {formatINR(bal.balanceDue)}
                        </span>
                        {bal.hasPartialOrDiscount
                          ? ` (${lang === "hinglish" ? "paid" : "paid"} ${formatINR(bal.paidTowardsDue)})`
                          : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWaPreviewStudent(student)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#EFFAF5] px-3 text-xs font-semibold text-[#065F46] transition hover:bg-emerald-100"
                      >
                        <IconWhatsApp className="h-3.5 w-3.5" />
                        {t.dashboard.remind}
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate("fees")}
                        className="min-h-[38px] rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                      >
                        {lang === "hinglish" ? "Fees me pay" : "Open Fees"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}

        <div className={`space-y-5 ${canFees ? "lg:col-span-5" : "lg:col-span-12"}`}>
          {canReports && (
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#1C1917]">
                {t.dashboard.recentPayments}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("fees")}
                className="text-xs font-semibold text-teal-800 hover:underline"
              >
                {t.dashboard.history}
              </button>
            </div>
            {recentPayments.length === 0 ? (
              <p className="mt-4 text-sm text-[#57534E]">
                {t.dashboard.noPayments}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#E7E2D9]">
                {recentPayments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1C1917]">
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
                        · {formatDateShort(pay.paidDate)} · {pay.method}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-[#065F46]">
                      +{formatINR(pay.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {canAdmission && (
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#1C1917]">
                  {lang === "hinglish" ? "Enquiry Register" : "Enquiries"}
                </h2>
                <p className="text-xs text-[#57534E]">
                  {waitingList.length === 1
                    ? lang === "hinglish"
                      ? "1 active enquiry"
                      : "1 active enquiry"
                    : lang === "hinglish"
                    ? `${waitingList.length} active enquiries`
                    : `${waitingList.length} active enquiries`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("waiting")}
                className="text-xs font-semibold text-teal-800 hover:underline"
              >
                {t.dashboard.manage}
              </button>
            </div>
            {waitingList.length === 0 ? (
              <p className="mt-3 text-sm text-[#57534E]">
                {lang === "hinglish"
                  ? "Abhi koi enquiry nahi hai."
                  : "No enquiries yet."}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {waitingList.slice(0, 3).map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1C1917]">
                        {w.name}
                      </p>
                      <p className="text-xs text-[#57534E]">
                        {getShiftLabel(settings, w.preferredShift)}
                        {w.notes ? ` · ${w.notes}` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}
        </div>
      </div>
      )}

      <WhatsAppPreviewModal
        student={waPreviewStudent}
        settings={settings}
        onClose={() => setWaPreviewStudent(null)}
      />
    </div>
  );
}
