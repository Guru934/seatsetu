"use client";

import React, { useState } from "react";
import { IconCheck, IconWallet } from "@/components/Icons";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  getSubscriptionUpiUrl,
  PAYMENT_UPI_ID,
  PLAN_PRICING,
} from "@/lib/billing";
import { SubscriptionSummary } from "@/lib/subscription";
import { SubscriptionPlan } from "@/lib/types";

interface PlanPickerProps {
  libraryName: string;
  userEmail?: string;
  currentPlan?: SubscriptionPlan;
  summary?: SubscriptionSummary | null;
  defaultSelectedPlan?: "basic" | "pro";
}

export function PlanPicker({
  libraryName,
  userEmail,
  currentPlan,
  summary,
  defaultSelectedPlan,
}: PlanPickerProps) {
  const { t } = useLanguage();
  const initialPlan: "basic" | "pro" =
    defaultSelectedPlan ?? (currentPlan === "basic" ? "pro" : "pro");
  const [selectedPlan, setSelectedPlan] = useState<"basic" | "pro">(
    initialPlan
  );

  const hasUpi = PAYMENT_UPI_ID.trim().length > 0;
  const chosenPricing = PLAN_PRICING[selectedPlan];
  const chosenUpiUrl = getSubscriptionUpiUrl(selectedPlan, libraryName);
  const hasTrialDaysLeft =
    summary?.status === "trial" && (summary.daysRemaining ?? 0) > 0;

  const planTagline: Record<"basic" | "pro", string> = {
    basic: t.landing.basicTagline,
    pro: t.landing.proTagline,
  };

  const planFeatures: Record<"basic" | "pro", string[]> = {
    basic: t.billing.basicFeatures,
    pro: t.billing.proFeatures,
  };

  return (
    <div>
      <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-4">
        {(["basic", "pro"] as const).map((planKey) => {
          const info = PLAN_PRICING[planKey];
          const isSelected = selectedPlan === planKey;
          const isCurrentPaid =
            currentPlan === planKey && summary?.status === "active";

          return (
            <button
              key={planKey}
              type="button"
              onClick={() => setSelectedPlan(planKey)}
              aria-pressed={isSelected}
              className={`flex flex-col rounded-2xl p-4 text-left transition sm:p-5 ${
                isSelected
                  ? "border-2 border-teal-700 bg-white ring-2 ring-teal-700/10"
                  : "border border-[#E7E2D9] bg-[#FAF7F2]/60 hover:border-[#D6CFC2] hover:bg-white"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#1C1917]">
                  {info.name}
                </h3>
                <div className="flex items-center gap-1.5">
                  {isCurrentPaid && (
                    <span className="rounded-full bg-[#EFFAF5] px-2 py-0.5 text-[10px] font-semibold text-[#065F46]">
                      {t.common.current}
                    </span>
                  )}
                  {planKey === "pro" && !isCurrentPaid && (
                    <span className="rounded-full bg-[#B45309] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      {t.common.popular}
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-1 text-xs text-[#57534E]">
                {planTagline[planKey]}
              </p>

              <div className="mt-3.5 flex items-baseline gap-1">
                <span className="font-display text-3xl font-semibold text-[#1C1917]">
                  ₹{info.price}
                </span>
                <span className="text-xs font-medium text-[#57534E]">
                  {t.common.monthUnit}
                </span>
              </div>

              <ul className="mt-4 flex-1 space-y-2 text-xs text-[#44403C]">
                {planFeatures[planKey].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div
                className={`mt-4 flex w-full items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isSelected
                    ? "border-[#CCE3DF] bg-[#EEF6F4] text-teal-900"
                    : "border-[#E7E2D9] bg-white text-[#57534E]"
                }`}
              >
                {isSelected
                  ? t.billing.selectedLabel(info.name, info.price)
                  : t.billing.selectLabel(info.name)}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-5 rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-4 text-sm text-[#134E4A]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">
              {chosenPricing.name} Plan — ₹{chosenPricing.price}
              {t.common.monthUnit}
            </p>
            <p className="mt-0.5 text-xs text-[#115E59]">
              {hasTrialDaysLeft
                ? t.billing.trialCarryOver(summary.daysRemaining)
                : t.billing.verifyNote}
            </p>
          </div>
          {chosenUpiUrl && (
            <a
              href={chosenUpiUrl}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <IconWallet className="h-4 w-4" />
              {t.billing.payWithUpi(chosenPricing.price)}
            </a>
          )}
        </div>

        <div className="mt-3 space-y-1 border-t border-[#CCE3DF] pt-3 text-xs leading-relaxed text-[#134E4A]">
          {hasUpi ? (
            <>
              <p>
                {t.billing.step1Prefix}{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#115E59]">
                  {PAYMENT_UPI_ID}
                </code>{" "}
                {t.billing.step1Amount(chosenPricing.price)}
              </p>
              <p>{t.billing.step2(userEmail ?? "—", libraryName)}</p>
              <p>{t.billing.step3}</p>
            </>
          ) : (
            <>
              <p className="font-semibold">{t.billing.noUpiTitle}</p>
              <p>{t.billing.noUpiDesc(userEmail ?? "—", libraryName)}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface PlanPickerModalProps {
  open: boolean;
  onClose: () => void;
  libraryName: string;
  userEmail?: string;
  currentPlan?: SubscriptionPlan;
  summary?: SubscriptionSummary | null;
}

export function PlanPickerModal({
  open,
  onClose,
  libraryName,
  userEmail,
  currentPlan,
  summary,
}: PlanPickerModalProps) {
  const { t } = useLanguage();

  let subtitle = t.billing.planPickerSubtitleDefault;
  if (summary?.status === "trial") {
    subtitle = t.billing.planPickerSubtitleTrial(summary.daysRemaining);
  } else if (summary?.status === "active" && currentPlan) {
    const label = currentPlan === "pro" ? "Pro" : "Basic";
    subtitle = t.billing.planPickerSubtitleActive(
      label,
      summary.daysRemaining,
      summary.formattedExpiry
    );
  } else if (summary?.status === "expired") {
    subtitle = t.billing.planPickerSubtitleExpired;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.billing.planPickerTitle}
      subtitle={subtitle}
      maxWidthClass="max-w-2xl"
    >
      <PlanPicker
        libraryName={libraryName}
        userEmail={userEmail}
        currentPlan={currentPlan}
        summary={summary}
      />
    </Modal>
  );
}
