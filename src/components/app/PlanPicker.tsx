"use client";

import React, { useState } from "react";
import { IconCheck, IconWallet } from "@/components/Icons";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  BILLING_CYCLES,
  getPlanDisplayName,
  getSubscriptionUpiUrl,
  PAYMENT_UPI_ID,
  SEATSETU_PLAN,
} from "@/lib/billing";
import { SubscriptionSummary } from "@/lib/subscription";
import { BillingCycle, SubscriptionPlan } from "@/lib/types";

interface PlanPickerProps {
  libraryName: string;
  userEmail?: string;
  currentPlan?: SubscriptionPlan;
  summary?: SubscriptionSummary | null;
  defaultCycle?: BillingCycle;
}

export function PlanPicker({
  libraryName,
  userEmail,
  currentPlan,
  summary,
  defaultCycle = "monthly",
}: PlanPickerProps) {
  const { t, lang } = useLanguage();
  const [cycle, setCycle] = useState<BillingCycle>(defaultCycle);

  const hasUpi = PAYMENT_UPI_ID.trim().length > 0;
  const chosenCycle = BILLING_CYCLES[cycle];
  const chosenUpiUrl = getSubscriptionUpiUrl(cycle, libraryName);
  const hasTrialDaysLeft =
    summary?.status === "trial" && (summary.daysRemaining ?? 0) > 0;

  const isYearly = cycle === "yearly";
  const allFeatures = t.billing.singlePlanFeatures;

  return (
    <div>
      {/* Billing Cycle Toggle */}
      <div className="mb-4 flex items-center justify-center">
        <div
          className="inline-flex rounded-xl border border-[#E7E2D9] bg-[#F4EFE6] p-1"
          role="group"
          aria-label="Billing cycle"
        >
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition ${
              !isYearly
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            {lang === "hinglish" ? "Monthly · ₹499" : "Monthly · ₹499"}
          </button>
          <button
            type="button"
            onClick={() => setCycle("yearly")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition ${
              isYearly
                ? "bg-white text-[#1C1917] shadow-xs"
                : "text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            <span>{lang === "hinglish" ? "Yearly · ₹4,990" : "Yearly · ₹4,990"}</span>
            <span className="rounded-full bg-[#EFFAF5] px-1.5 py-0.5 text-[10px] font-bold text-[#065F46]">
              {lang === "hinglish" ? "2 mo free" : "Save ₹998"}
            </span>
          </button>
        </div>
      </div>

      {/* Single Plan Card */}
      <div className="relative rounded-2xl border-2 border-teal-700 bg-white p-5 shadow-[0_8px_28px_rgba(15,118,110,0.08)] sm:p-6">
        <span className="inline-flex items-center rounded-full bg-[#B45309] px-2.5 py-0.5 text-[10px] font-semibold text-white">
          {lang === "hinglish" ? "Launch Offer" : "Launch Offer"}
        </span>

        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold text-[#1C1917]">
              {SEATSETU_PLAN.name}
            </h3>
            <p className="mt-0.5 text-xs text-[#57534E]">
              {lang === "hinglish"
                ? "Ek hi plan — saare features, unlimited seats."
                : "One simple plan — every feature unlocked, unlimited seats."}
            </p>
          </div>
          {summary?.status === "active" && currentPlan && (
            <span className="rounded-full bg-[#EFFAF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
              {t.common.current}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-baseline gap-2">
          <span className="text-base font-medium text-[#78716C] line-through">
            ₹{chosenCycle.regularPrice.toLocaleString("en-IN")}
          </span>
          <span className="font-display text-4xl font-semibold tracking-tight text-[#1C1917]">
            ₹{chosenCycle.price.toLocaleString("en-IN")}
          </span>
          <span className="text-xs font-medium text-[#57534E]">
            {isYearly
              ? lang === "hinglish"
                ? "/saal"
                : "/year"
              : t.common.monthUnit}
          </span>
        </div>
        {isYearly && (
          <p className="mt-1 text-xs font-medium text-[#065F46]">
            {lang === "hinglish"
              ? "Sirf ₹416/mahina — 2 mahine free milte hain!"
              : "Works out to ₹416/month — 2 months free!"}
          </p>
        )}

        <ul className="mt-5 grid gap-2 text-xs text-[#44403C] sm:grid-cols-2">
          {allFeatures.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* UPI Payment Box */}
      <div className="mt-5 rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-4 text-sm text-[#134E4A]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">
              {SEATSETU_PLAN.name} ({chosenCycle.label}) — ₹
              {chosenCycle.price.toLocaleString("en-IN")}
            </p>
            <p className="mt-0.5 text-xs text-[#115E59]">
              {hasTrialDaysLeft
                ? t.billing.trialCarryOver(summary.daysRemaining)
                : isYearly
                ? lang === "hinglish"
                  ? "Payment verify hote hi plan 12 mahine ke liye activate/extend ho jayega."
                  : "Your plan activates or extends for 12 months once payment is verified."
                : t.billing.verifyNote}
            </p>
          </div>
          {chosenUpiUrl && (
            <a
              href={chosenUpiUrl}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <IconWallet className="h-4 w-4" />
              {t.billing.payWithUpi(chosenCycle.price)}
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
                {t.billing.step1Amount(chosenCycle.price)}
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
    const label = getPlanDisplayName(currentPlan);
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
