"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { GpsLabsLogo } from "@/components/GpsLabsLogo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import {
  HeroPhoneSeatMapPreview,
  NewFeaturesVisualGrid,
} from "@/components/landing/LandingVisuals";
import {
  getSupportFaqs,
  getSupportMailtoUrl,
  getSupportWhatsAppUrl,
  SUPPORT_EMAIL,
} from "@/lib/support";
import {
  IconAlert,
  IconArrowRight,
  IconBarChart,
  IconCheck,
  IconClock,
  IconGrid,
  IconList,
  IconMail,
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

export function LandingView() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const demoWaUrl = getSupportWhatsAppUrl(lang, "demo");
  const supportMailUrl = getSupportMailtoUrl("SeatSetu Demo & Inquiry");
  const faqs = getSupportFaqs(lang);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    const search = window.location.search;
    if (
      hash.includes("type=signup") ||
      hash.includes("type=recovery") ||
      hash.includes("access_token=") ||
      search.includes("type=signup") ||
      search.includes("type=recovery")
    ) {
      router.replace(`/login${search}${hash}`);
    }
  }, [router]);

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
            <a href="#faq" className="transition hover:text-teal-700">
              {lang === "hinglish" ? "Help" : "FAQ"}
            </a>
            <a href="#contact" className="transition hover:text-teal-700">
              {lang === "hinglish" ? "Contact" : "Contact"}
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
                href="/login?mode=signup"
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

          {/* Authentic Phone Frame Seat Map Preview */}
          <div className="lg:col-span-5">
            <HeroPhoneSeatMapPreview lang={lang} />
          </div>
        </div>
      </section>

      {/* Problems (Compact) */}
      <section id="problems" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B45309]">
            {t.landing.problemsEyebrow}
          </p>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
            {t.landing.problemsTitle}
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {t.landing.problems.map((item) => (
            <div
              key={item.title}
              className="flex flex-col gap-2 rounded-2xl border border-[#E7E2D9] bg-white p-4"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FDF0F2] text-rose-700">
                <IconAlert className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                {item.title}
              </h3>
              <p className="text-xs leading-snug text-[#57534E]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* New Features Visual Showcase */}
      <NewFeaturesVisualGrid lang={lang} />

      {/* Core Features (Short icon + 1-line cards) */}
      <section id="features" className="border-y border-[#E7E2D9] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
              {t.landing.featuresEyebrow}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
              {t.landing.featuresTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#57534E]">
              {t.landing.featuresSubtitle}
            </p>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {t.landing.features.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx] ?? IconGrid;
              return (
                <div
                  key={feat.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#E7E2D9] bg-[#FAF7F2]/60 p-4 transition hover:border-[#99C5C0] hover:bg-white"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] text-teal-800">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#1C1917]">
                      {feat.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-[#57534E]">
                      {feat.desc}
                    </p>
                  </div>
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

        <div className="mx-auto mt-12 max-w-xl">
          <div className="relative flex flex-col rounded-2xl border-2 border-teal-700 bg-white p-6 shadow-[0_12px_36px_rgba(15,118,110,0.09)] sm:p-8">
            <span className="absolute -top-3 right-6 rounded-full bg-[#B45309] px-3 py-0.5 text-[11px] font-semibold text-white">
              {lang === "hinglish" ? "Launch Offer" : "Launch Offer"}
            </span>

            <h3 className="text-xl font-semibold text-[#1C1917]">SeatSetu</h3>
            <p className="mt-1 text-sm text-[#57534E]">
              {lang === "hinglish"
                ? "Ek hi simple plan — har library ke liye saare features unlocked."
                : "One simple plan — every feature unlocked for your library."}
            </p>

            <div className="mt-6 flex flex-wrap items-baseline gap-2.5">
              <span className="text-lg font-medium text-[#78716C] line-through">
                ₹599
              </span>
              <span className="font-display text-5xl font-semibold tracking-tight text-[#1C1917]">
                ₹499
              </span>
              <span className="text-sm font-medium text-[#57534E]">
                {t.common.monthUnit}
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold text-[#065F46]">
              {lang === "hinglish"
                ? "Yearly plan: ₹4,990/saal (2 mahine free) · 14 din free trial"
                : "Yearly option: ₹4,990/year (2 months free) · 14-day free trial"}
            </p>

            <ul className="mt-7 grid gap-3 text-sm text-[#44403C] sm:grid-cols-2">
              {t.billing.singlePlanFeatures.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <Link
              href="/login?mode=signup"
              className="mt-8 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {t.landing.proCta}
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <p className="mt-2.5 text-center text-xs text-[#57534E]">
              {t.landing.trialNote}
            </p>
            <Link
              href="/demo"
              className="mt-2 block text-center text-xs font-semibold text-teal-800 transition hover:underline"
            >
              {t.landing.tryDemoLink} →
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ / Help Section */}
      <section id="faq" className="border-t border-[#E7E2D9] bg-white">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
              {lang === "hinglish" ? "Help & Support" : "Help & Support"}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
              {lang === "hinglish" ? "Aam sawal aur jawab" : "Common questions"}
            </h2>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {faqs.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-[#E7E2D9] bg-[#FAF7F2]/60 p-4 sm:p-5"
              >
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  {item.q}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#57534E] sm:text-[13px]">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
              {lang === "hinglish" ? "Seedha contact karein" : "Get in touch"}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
              {lang === "hinglish"
                ? "Demo ke liye message karein"
                : "Message us for a live demo"}
            </h2>
            <p className="mt-2 text-sm text-[#44403C]">
              {lang === "hinglish"
                ? "Apni library ka layout, shifts ya pricing ke baare me puchhna ho to Gps Labs team se WhatsApp ya email par baat karein."
                : "Questions about your hall layout, shifts, or pricing? Reach the Gps Labs team directly on WhatsApp or email."}
            </p>
          </div>

          <div className="mt-5 flex shrink-0 flex-col gap-2.5 sm:mt-0 sm:min-w-[260px]">
            <a
              href={demoWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white transition hover:bg-[#115E59]"
            >
              <IconWhatsApp className="h-4.5 w-4.5 shrink-0" />
              <span>
                {lang === "hinglish"
                  ? "WhatsApp par message karein"
                  : "Chat on WhatsApp"}
              </span>
            </a>
            <a
              href={supportMailUrl}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CCE3DF] bg-white px-4 text-xs font-semibold text-[#134E4A] transition hover:bg-[#FAF7F2] sm:text-sm"
            >
              <IconMail className="h-4 w-4 shrink-0 text-teal-800" />
              <span>{SUPPORT_EMAIL}</span>
            </a>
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
      <footer className="border-t border-[#E7E2D9] bg-white pb-20 sm:pb-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6">
          <div>
            <Logo />
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#E7E2D9] bg-[#FAF7F2] px-2.5 py-1 text-xs font-medium text-[#44403C]">
              <GpsLabsLogo className="h-4 w-4 shrink-0" />
              <span>by Gps Labs</span>
            </div>
            <p className="mt-2.5 text-xs text-[#57534E]">
              {t.landing.footerTagline}
            </p>
            <p className="mt-1 text-xs font-medium text-[#57534E]">
              {t.landing.footerLocation}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a
                href={supportMailUrl}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#115E59] hover:underline"
              >
                <IconMail className="h-3.5 w-3.5" />
                {SUPPORT_EMAIL}
              </a>
              <a
                href={demoWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                title={
                  lang === "hinglish"
                    ? "Demo ke liye WhatsApp par message karein"
                    : "Chat on WhatsApp"
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-3 py-1 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
              >
                <IconWhatsApp className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#44403C]">
            <a href="#features" className="hover:text-teal-700">
              {t.landing.footerFeatures}
            </a>
            <a href="#pricing" className="hover:text-teal-700">
              {t.landing.footerPricing}
            </a>
            <a href="#faq" className="hover:text-teal-700">
              {lang === "hinglish" ? "Help" : "FAQ"}
            </a>
            <a href="#contact" className="hover:text-teal-700">
              Contact
            </a>
            <Link href="/terms" className="hover:text-teal-700">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-teal-700">
              Privacy
            </Link>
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
