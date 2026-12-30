"use client";

import React from "react";
import { IconAlert, IconSparkle } from "@/components/Icons";
import { SubscriptionSummary } from "@/lib/subscription";

interface TrialBannerProps {
  summary: SubscriptionSummary;
  onOpenPlanPicker?: () => void;
}

export function TrialBanner({ summary, onOpenPlanPicker }: TrialBannerProps) {
  if (summary.status !== "trial") return null;

  const urgent = summary.isExpiringSoon;
  const daysText =
    summary.daysRemaining === 1
      ? "1 din bacha hai"
      : `${summary.daysRemaining} din bache hain`;

  return (
    <div
      role="status"
      className={
        urgent
          ? "border-b border-amber-300 bg-amber-500 px-4 py-2 text-white"
          : "border-b border-teal-200 bg-teal-50 px-4 py-2 text-teal-900"
      }
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium sm:text-sm">
        <div className="flex min-w-0 items-center gap-2">
          {urgent ? (
            <IconAlert className="h-4 w-4 shrink-0 text-white" />
          ) : (
            <IconSparkle className="h-4 w-4 shrink-0 text-teal-700" />
          )}
          <span className="leading-snug">
            <strong className="font-bold">Free trial: {daysText}</strong>
            {summary.formattedExpiry
              ? ` (${summary.formattedExpiry} tak)`
              : ""}
            {urgent
              ? " — Band hone se pehle Basic/Pro plan activate kar lein."
              : " — Card nahi chahiye, sab features chalu hain."}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              urgent
                ? "hidden rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white sm:inline-block"
                : "hidden rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 sm:inline-block"
            }
          >
            Basic ₹499/mo • Pro ₹999/mo
          </span>
          {onOpenPlanPicker && (
            <button
              type="button"
              onClick={onOpenPlanPicker}
              className={
                urgent
                  ? "shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-bold text-amber-700 shadow-sm transition hover:bg-amber-50"
                  : "shrink-0 rounded-lg bg-teal-700 px-3 py-1 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800"
              }
            >
              Plan lein
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
