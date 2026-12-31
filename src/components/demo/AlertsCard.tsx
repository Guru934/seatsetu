"use client";

import React from "react";
import { IconAlert, IconBell, IconInbox, IconSparkle } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { formatINR } from "@/lib/date";
import { SubscriptionSummary } from "@/lib/subscription";

interface AlertsCardProps {
  pendingJoinCount: number;
  pendingClaimsCount?: number;
  overdueCount: number;
  overdueAmount: number;
  dueSoonCount: number;
  showAmount?: boolean;
  subscriptionSummary?: SubscriptionSummary | null;
  onNavigate: (tab: "requests" | "fees" | "settings") => void;
}

export function AlertsCard({
  pendingJoinCount,
  pendingClaimsCount = 0,
  overdueCount,
  overdueAmount,
  dueSoonCount,
  showAmount = true,
  subscriptionSummary,
  onNavigate,
}: AlertsCardProps) {
  const { t, lang } = useLanguage();
  const showTrial =
    subscriptionSummary &&
    subscriptionSummary.status === "trial" &&
    subscriptionSummary.daysRemaining <= 7;

  const hasAlerts =
    pendingJoinCount > 0 ||
    pendingClaimsCount > 0 ||
    overdueCount > 0 ||
    dueSoonCount > 0 ||
    Boolean(showTrial);

  if (!hasAlerts) return null;

  return (
    <section
      aria-label={t.alertsCard.title}
      className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconBell className="h-4.5 w-4.5 text-teal-700" />
          <h2 className="text-sm font-semibold text-[#1C1917]">
            {t.alertsCard.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="text-xs font-semibold text-teal-800 hover:underline"
        >
          {t.alertsCard.manageNotifs}
        </button>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {pendingClaimsCount > 0 && (
          <button
            type="button"
            onClick={() => onNavigate("fees")}
            className="flex items-center gap-3 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3.5 py-2.5 text-left transition hover:border-[#E5C17B]"
          >
            <IconBell className="h-4.5 w-4.5 shrink-0 text-[#B45309]" />
            <span className="min-w-0 flex-1 text-xs font-semibold text-[#78350F]">
              {t.alertsCard.pendingClaims(pendingClaimsCount)}
            </span>
          </button>
        )}

        {pendingJoinCount > 0 && (
          <button
            type="button"
            onClick={() => onNavigate("requests")}
            className="flex items-center gap-3 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3.5 py-2.5 text-left transition hover:border-[#E5C17B]"
          >
            <IconInbox className="h-4.5 w-4.5 shrink-0 text-[#B45309]" />
            <span className="min-w-0 flex-1 text-xs font-semibold text-[#78350F]">
              {t.alertsCard.pendingRequests(pendingJoinCount)}
            </span>
          </button>
        )}

        {(overdueCount > 0 || dueSoonCount > 0) && (
          <button
            type="button"
            onClick={() => onNavigate("fees")}
            className="flex items-center gap-3 rounded-xl border border-rose-200 bg-[#FDF0F2] px-3.5 py-2.5 text-left transition hover:border-rose-300"
          >
            <IconAlert className="h-4.5 w-4.5 shrink-0 text-rose-700" />
            <span className="min-w-0 flex-1 text-xs font-semibold text-[#881337]">
              {overdueCount > 0
                ? showAmount
                  ? t.alertsCard.overdueFees(overdueCount, formatINR(overdueAmount))
                  : lang === "hinglish"
                  ? `${overdueCount} student ki fees overdue hai`
                  : `${overdueCount} ${overdueCount === 1 ? "student" : "students"} with overdue fees`
                : t.alertsCard.dueSoonFees(dueSoonCount)}
            </span>
          </button>
        )}

        {showTrial && subscriptionSummary && (
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="flex items-center gap-3 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3.5 py-2.5 text-left transition hover:border-[#99C5C0]"
          >
            <IconSparkle className="h-4.5 w-4.5 shrink-0 text-teal-800" />
            <span className="min-w-0 flex-1 text-xs font-semibold text-[#134E4A]">
              {t.alertsCard.trialLeft(subscriptionSummary.daysRemaining)}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
