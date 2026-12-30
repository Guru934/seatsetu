"use client";

import React, { useState } from "react";
import { IconCheck, IconWallet } from "@/components/Icons";
import { Modal } from "@/components/Modal";
import {
  getSubscriptionUpiUrl,
  PAYMENT_UPI_ID,
  PLAN_PRICING,
} from "@/lib/billing";
import { SubscriptionSummary } from "@/lib/subscription";
import { SubscriptionPlan } from "@/lib/types";

const PLAN_FEATURES: Record<"basic" | "pro", string[]> = {
  basic: [
    "Up to 60 seats + visual seat map",
    "Morning / Evening / Full Day shifts",
    "Fee tracking & WhatsApp reminders",
    "Mobile-first dashboard",
  ],
  pro: [
    "Everything in Basic plan",
    "Unlimited seats & multiple halls",
    "Waiting list auto-suggestions",
    "Monthly reports & CSV export",
  ],
};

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

  return (
    <div>
      {/* Plans Grid */}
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
                  ? "border-2 border-teal-700 bg-white shadow-sm ring-2 ring-teal-100"
                  : "border border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {info.name}
                </h3>
                <div className="flex items-center gap-1.5">
                  {isCurrentPaid && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Current
                    </span>
                  )}
                  {planKey === "pro" && !isCurrentPaid && (
                    <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      Popular
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{info.tagline}</p>

              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-slate-900">
                  ₹{info.price}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {info.periodLabel}
                </span>
              </div>

              <ul className="mt-4 flex-1 space-y-2 text-xs text-slate-700">
                {PLAN_FEATURES[planKey].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex w-full items-center justify-center rounded-xl border px-3 py-1.5 text-xs font-semibold transition">
                <span
                  className={
                    isSelected
                      ? "text-teal-800"
                      : "text-slate-600"
                  }
                >
                  {isSelected
                    ? `Selected: ${info.name} (₹${info.price})`
                    : `${info.name} chunein`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected plan payment action */}
      <div className="mt-5 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-bold">
              {chosenPricing.name} Plan — ₹{chosenPricing.price}
              {chosenPricing.periodLabel}
            </p>
            <p className="mt-0.5 text-xs text-teal-800">
              {hasTrialDaysLeft
                ? `Trial ke bache ${summary.daysRemaining} din paid period me add ho jayenge.`
                : "Payment verify hote hi plan 1 mahine ke liye activate/extend ho jayega."}
            </p>
          </div>
          {chosenUpiUrl && (
            <a
              href={chosenUpiUrl}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800"
            >
              <IconWallet className="h-4 w-4" />
              UPI se ₹{chosenPricing.price} Pay karein
            </a>
          )}
        </div>

        <div className="mt-3 space-y-1 border-t border-teal-200/80 pt-3 text-xs leading-relaxed text-teal-900">
          {hasUpi ? (
            <>
              <p>
                1. Upar button se ya UPI ID{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-teal-900">
                  {PAYMENT_UPI_ID}
                </code>{" "}
                par <strong>₹{chosenPricing.price}</strong> payment karein.
              </p>
              <p>
                2. Payment screenshot ke saath apna registered email (
                <strong>{userEmail ?? "aapka email"}</strong>) aur library naam (
                <strong>{libraryName}</strong>) Gps Labs ko bhejein.
              </p>
              <p>
                3. Payment ke baad plan activate ho jayega aur trial ke bache din
                paid period me add ho jayenge.
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold">
                Payment ke liye Gps Labs se sampark karein.
              </p>
              <p>
                Activation ke waqt apna registered email (
                <strong>{userEmail ?? "aapka email"}</strong>) aur library naam (
                <strong>{libraryName}</strong>) share karein. Payment ke baad
                plan activate ho jayega aur trial ke bache din paid period me
                add ho jayenge.
              </p>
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
  let subtitle = "Apni library ke hisaab se sahi plan chunein.";
  if (summary?.status === "trial") {
    subtitle = `Abhi Free Trial par hain (${summary.daysRemaining} din bache hain).`;
  } else if (summary?.status === "active" && currentPlan) {
    const label = currentPlan === "pro" ? "Pro" : "Basic";
    subtitle = `Current Plan: ${label} (${summary.daysRemaining} din bache hain${summary.formattedExpiry ? `, ${summary.formattedExpiry} tak` : ""}).`;
  } else if (summary?.status === "expired") {
    subtitle = "Aapka trial/plan expire ho chuka hai.";
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="SeatSetu Plan Chunein"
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
