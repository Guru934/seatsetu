"use client";

import React from "react";
import { Logo } from "@/components/Logo";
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
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto max-w-3xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <IconLogOut className="h-4 w-4" />
            Logout
          </button>
        </div>

        {/* Main Card */}
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
            Trial / Subscription khatam ho gaya
          </div>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {libraryName} ko continue chalane ke liye plan chunein
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {summary.formattedExpiry
              ? `Aapka plan ${summary.formattedExpiry} ko expire ho gaya.`
              : "Aapka free trial khatam ho chuka hai."}{" "}
            <strong className="font-semibold text-emerald-700">
              Aapka saara data (students, seats, fees history) bilkul safe hai.
            </strong>{" "}
            Plan activate hote hi sab kuch pehle jaisa khul jayega.
          </p>

          {userEmail && (
            <p className="mt-2 text-xs text-slate-500">
              Account:{" "}
              <span className="font-medium text-slate-700">{userEmail}</span>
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
