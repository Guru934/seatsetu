"use client";

import React from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconArrowRight,
  IconBarChart,
  IconCheck,
  IconClock,
  IconGrid,
  IconList,
  IconRupee,
  IconWhatsApp,
} from "@/components/Icons";

const FEATURE_ICONS = [
  IconGrid,
  IconClock,
  IconWhatsApp,
  IconRupee,
  IconList,
  IconBarChart,
];

const DEMO_SEATS: { num: number; status: "occupied" | "free" | "expiring" | "expired" }[] = [
  { num: 1, status: "occupied" },
  { num: 2, status: "expired" },
  { num: 3, status: "expiring" },
  { num: 4, status: "occupied" },
  { num: 5, status: "occupied" },
  { num: 6, status: "free" },
  { num: 7, status: "expiring" },
  { num: 8, status: "occupied" },
  { num: 9, status: "free" },
  { num: 10, status: "occupied" },
  { num: 11, status: "occupied" },
  { num: 12, status: "free" },
];

const STATUS_STYLE: Record<string, string> = {
  occupied: "border-[#99C5C0] bg-[#EEF6F5] text-[#134E4A]",
  free: "border-dashed border-emerald-500 bg-[#EFFAF5] text-[#065F46]",
  expiring: "border-2 border-amber-500 bg-[#FEF6E4] text-[#92400E]",
  expired: "border-2 border-rose-600 bg-[#FDF0F2] text-[#881337]",
};

export function LandingView() {
  const { t, lang } = useLanguage();

  const statusLabel: Record<string, string> = {
    occupied: lang === "hinglish" ? "Occ" : "Used",
    free: "Free",
    expiring: "≤3d",
    expired: "Due",
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#E7E2D9] bg-[#FAF7F2]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="shrink-0">
            <Logo />
          </Link>

          <nav
            className="hidden items-center gap-7 text-sm font-medium text-[#44403C] lg:flex"
            aria-label="Primary navigation"
          >
            <a href="#problems" className="transition hover:text-teal-700">
              {t.landing.navProblems}
            </a>
            <a href="#features" className="transition hover:text-teal-700">
              {t.landing.navFeatures}
            </a>
            <a href="#pricing" className="transition hover:text-teal-700">
              {t.landing.navPricing}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <LanguageToggle compact />
            <Link
              href="/login"
              className="hidden min-h-[36px] items-center rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#1C1917] transition hover:border-[#A8A29E] hover:bg-[#F4EFE6] sm:inline-flex"
            >
              {t.landing.navLogin}
            </Link>
            <Link
              href="/demo"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800 sm:px-4 sm:text-sm"
            >
              <span className="whitespace-nowrap">{t.landing.navDemo}</span>
              <IconArrowRight className="hidden h-3.5 w-3.5 sm:block" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="border-b border-[#E7E2D9]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-14 lg:py-24">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#D6CFC2] bg-white px-3.5 py-1 text-xs font-semibold text-[#44403C]">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-700" aria-hidden="true" />
              {t.landing.heroEyebrow}
            </p>

            <h1 className="font-display mt-6 text-[34px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#1C1917] sm:text-5xl lg:text-[54px]">
              {t.landing.heroTitleLead}{" "}
              <span className="text-teal-800">{t.landing.heroTitleAccent}</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#44403C] sm:text-[17px]">
              {t.landing.heroSubtitle}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/login"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 text-sm font-semibold text-white transition hover:bg-teal-800 sm:text-base"
              >
                {t.landing.heroSecondaryCta}
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#D6CFC2] bg-white px-6 text-sm font-semibold text-[#1C1917] transition hover:bg-[#F4EFE6] sm:text-base"
              >
                {t.landing.heroPrimaryCta}
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-[#57534E]">
              {[t.landing.heroTrust1, t.landing.heroTrust2, t.landing.heroTrust3].map(
                (item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <IconCheck className="h-4 w-4 shrink-0 text-teal-700" />
                    {item}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Authentic Product Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 shadow-[0_8px_30px_rgba(28,25,23,0.06)] sm:p-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#E7E2D9] pb-3.5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-teal-700">
                    Nalanda Library · {t.landing.previewLabel}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">
                    {t.landing.previewShift}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-300 bg-[#EFFAF5] px-2.5 py-1 text-[11px] font-semibold text-[#065F46]">
                  {t.landing.previewFreePill}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {DEMO_SEATS.map((seat) => (
                  <div
                    key={seat.num}
                    className={`flex h-[52px] flex-col items-center justify-center rounded-xl border text-xs font-semibold ${STATUS_STYLE[seat.status]}`}
                  >
                    <span className="leading-none">S-{seat.num}</span>
                    <span className="mt-1 text-[10px] font-medium leading-none opacity-85">
                      {statusLabel[seat.status]}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#78350F]">
                    Priya Kumari · Seat #2 (NEET)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#92400E]">
                    ₹700 · {t.landing.previewOverdueTitle}
                  </p>
                </div>
                <Link
                  href="/demo?tab=fees"
                  className="shrink-0 rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-teal-800"
                >
                  {t.landing.previewRemindBtn}
                </Link>
              </div>

              <Link
                href="/demo"
                className="mt-3.5 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1C1917] px-4 text-xs font-semibold text-white transition hover:bg-[#292524]"
              >
                {t.landing.previewOpenDemo}
                <IconArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Problems */}
      <section id="problems" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B45309]">
            {t.landing.problemsEyebrow}
          </p>
          <h2 className="font-display mt-2 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
            {t.landing.problemsTitle}
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.landing.problems.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-[#E7E2D9] bg-white p-5 transition hover:border-[#D6CFC2]"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF0F2] text-rose-700">
                <IconAlert className="h-4.5 w-4.5" />
              </div>
              <h3 className="mt-4 text-[15px] font-semibold text-[#1C1917]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-[#E7E2D9] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
              {t.landing.featuresEyebrow}
            </p>
            <h2 className="font-display mt-2 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
              {t.landing.featuresTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
              {t.landing.featuresSubtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {t.landing.features.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx] ?? IconGrid;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-[#E7E2D9] bg-[#FAF7F2]/60 p-6 transition hover:border-[#99C5C0] hover:bg-white"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] text-teal-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#1C1917]">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
            {t.landing.pricingEyebrow}
          </p>
          <h2 className="font-display mt-2 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
            {t.landing.pricingTitle}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
            {t.landing.pricingSubtitle}
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
          {/* Basic */}
          <div className="flex flex-col rounded-2xl border border-[#E7E2D9] bg-white p-6 sm:p-8">
            <h3 className="text-lg font-semibold text-[#1C1917]">Basic</h3>
            <p className="mt-1 text-sm text-[#57534E]">
              {t.landing.basicTagline}
            </p>
            <div className="mt-6 flex items-baseline gap-1">
              <span className="font-display text-4xl font-semibold tracking-tight text-[#1C1917]">
                ₹499
              </span>
              <span className="text-sm font-medium text-[#57534E]">
                {t.common.monthUnit}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-teal-800">
              {t.landing.trialNote}
            </p>

            <ul className="mt-7 flex-1 space-y-3 text-sm text-[#44403C]">
              {t.landing.basicFeatures.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <Link
              href="/login"
              className="mt-8 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-teal-700 bg-white px-4 text-sm font-semibold text-teal-800 transition hover:bg-[#EEF6F4]"
            >
              {t.landing.basicCta}
            </Link>
            <Link
              href="/demo"
              className="mt-3 block text-center text-xs font-semibold text-[#57534E] transition hover:text-teal-800 hover:underline"
            >
              {t.landing.tryDemoLink} →
            </Link>
          </div>

          {/* Pro */}
          <div className="relative flex flex-col rounded-2xl border-2 border-teal-700 bg-white p-6 shadow-[0_8px_28px_rgba(15,118,110,0.08)] sm:p-8">
            <span className="absolute -top-3 right-6 rounded-full bg-[#B45309] px-3 py-0.5 text-[11px] font-semibold text-white">
              {t.common.popular}
            </span>
            <h3 className="text-lg font-semibold text-[#1C1917]">Pro</h3>
            <p className="mt-1 text-sm text-[#57534E]">{t.landing.proTagline}</p>
            <div className="mt-6 flex items-baseline gap-1">
              <span className="font-display text-4xl font-semibold tracking-tight text-[#1C1917]">
                ₹999
              </span>
              <span className="text-sm font-medium text-[#57534E]">
                {t.common.monthUnit}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-teal-800">
              {t.landing.trialNote}
            </p>

            <ul className="mt-7 flex-1 space-y-3 text-sm text-[#44403C]">
              {t.landing.proFeatures.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <Link
              href="/login"
              className="mt-8 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {t.landing.proCta}
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/demo"
              className="mt-3 block text-center text-xs font-semibold text-[#57534E] transition hover:text-teal-800 hover:underline"
            >
              {t.landing.tryDemoLink} →
            </Link>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="rounded-2xl border border-teal-900/10 bg-[#115E59] px-6 py-12 text-center text-white sm:px-12 sm:py-16">
          <h2 className="font-display mx-auto max-w-2xl text-2xl font-semibold tracking-tight sm:text-4xl">
            {t.landing.ctaTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-teal-50/90 sm:text-base">
            {t.landing.ctaSubtitle}
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/demo"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-white px-7 text-sm font-semibold text-[#115E59] transition hover:bg-[#FAF7F2] sm:w-auto"
            >
              {t.landing.ctaButton}
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-white/30 px-6 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              {t.landing.navLogin}
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E7E2D9] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6">
          <div>
            <Logo />
            <p className="mt-3 text-xs text-[#57534E]">
              {t.landing.footerTagline}
            </p>
            <p className="mt-1 text-xs text-[#57534E]">
              {t.landing.footerLocation}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#44403C]">
            <a href="#features" className="hover:text-teal-700">
              {t.landing.footerFeatures}
            </a>
            <a href="#pricing" className="hover:text-teal-700">
              {t.landing.footerPricing}
            </a>
            <Link href="/login" className="hover:text-teal-700">
              {t.landing.footerLogin}
            </Link>
            <Link href="/demo" className="text-teal-800 hover:underline">
              {t.landing.footerDemo}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
