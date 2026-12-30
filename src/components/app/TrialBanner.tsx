"use client";

import React from "react";
import { IconAlert, IconSparkle } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { SubscriptionSummary } from "@/lib/subscription";

interface TrialBannerProps {
  summary: SubscriptionSummary;
  onOpenPlanPicker?: () => void;
}

export function TrialBanner({ summary, onOpenPlanPicker }: TrialBannerProps) {
  const { t } = useLanguage();
  if (summary.status !== "trial") return null;

  const urgent = summary.isExpiringSoon;
  const daysText = t.common.daysLeft(summary.daysRemaining);

  return (
    <div
      role="status"
      className={
        urgent
          ? "border-b border-[#B45309]/25 bg-[#B45309] px-4 py-2 text-white"
          : "border-b border-[#CCE3DF] bg-[#EEF6F4] px-4 py-2 text-[#134E4A]"
      }
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium sm:text-[13px]">
        <div className="flex min-w-0 items-center gap-2">
          {urgent ? (
            <IconAlert className="h-4 w-4 shrink-0 text-white" />
          ) : (
            <IconSparkle className="h-4 w-4 shrink-0 text-teal-700" />
          )}
          <span className="leading-snug">
            <strong className="font-semibold">
              {t.billing.trialBannerTitle(daysText)}
            </strong>
            {summary.formattedExpiry
              ? ` ${t.billing.trialBannerUntil(summary.formattedExpiry)}`
              : ""}
            {urgent ? t.billing.trialBannerUrgent : t.billing.trialBannerCalm}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              urgent
                ? "hidden rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white sm:inline-block"
                : "hidden rounded-full border border-[#CCE3DF] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 sm:inline-block"
            }
          >
            Basic ₹499/mo · Pro ₹999/mo
          </span>
          {onOpenPlanPicker && (
            <button
              type="button"
              onClick={onOpenPlanPicker}
              className={
                urgent
                  ? "shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#92400E] transition hover:bg-[#FEF6E4]"
                  : "shrink-0 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
              }
            >
              {t.billing.choosePlanBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
