"use client";

import React from "react";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { IconLogOut } from "@/components/Icons";
import { SubscriptionSummary } from "@/lib/subscription";
import { PlanPicker } from "./PlanPicker";

interface PaywallViewProps {
  libraryName: string;
  userEmail?: string;
  summary: SubscriptionSummary;
  onLogout: () => void;
}

export function PaywallView({
  libraryName,
  userEmail,
  summary,
  onLogout,
}: PaywallViewProps) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 text-[#1C1917] sm:py-12">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <div className="flex items-center gap-2">
            <LanguageToggle compact />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#F4EFE6]"
            >
              <IconLogOut className="h-4 w-4" />
              {t.common.logout}
            </button>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-[#E7E2D9] bg-white p-6 shadow-[0_6px_24px_rgba(28,25,23,0.04)] sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-[#FDF0F2] px-3 py-1 text-xs font-semibold text-[#881337]">
            {t.billing.paywallBadge}
          </div>

          <h1 className="font-display mt-3 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
            {t.billing.paywallTitle(libraryName)}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            {t.billing.paywallExpiredOn(summary.formattedExpiry)}{" "}
            <strong className="font-semibold text-[#065F46]">
              {t.billing.paywallDataSafe}
            </strong>{" "}
            {t.billing.paywallResumeNote}
          </p>

          {userEmail && (
            <p className="mt-2 text-xs text-[#57534E]">
              {t.billing.accountLabel}{" "}
              <span className="font-medium text-[#1C1917]">{userEmail}</span>
            </p>
          )}

          <div className="mt-6">
            <PlanPicker
              libraryName={libraryName}
              userEmail={userEmail}
              summary={summary}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
