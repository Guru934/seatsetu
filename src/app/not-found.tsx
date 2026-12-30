"use client";

import React from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { IconArrowRight, IconHome } from "@/components/Icons";
import { SUPPORT_EMAIL, getSupportMailtoUrl } from "@/lib/support";

export default function NotFound() {
  const { lang } = useLanguage();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] px-4 py-6 text-[#1C1917]">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
        <Link href="/">
          <Logo />
        </Link>
        <LanguageToggle compact />
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center py-12">
        <div className="w-full rounded-2xl border border-[#E7E2D9] bg-white p-6 text-center shadow-[0_6px_24px_rgba(28,25,23,0.04)] sm:p-10">
          <span className="inline-flex items-center rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-3 py-1 text-xs font-bold tracking-wide text-[#115E59]">
            404
          </span>
          <h1 className="font-display mt-4 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
            {lang === "hinglish" ? "Page nahi mila" : "Page not found"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            {lang === "hinglish"
              ? "Jo link aapne khola woh maujood nahi hai ya hata diya gaya hai. Neeche se Home ya Demo kholein."
              : "The link you opened does not exist or has been moved. Go back Home or explore the live Demo below."}
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <IconHome className="h-4 w-4" />
              {lang === "hinglish" ? "Home par jayein" : "Go Home"}
            </Link>
            <Link
              href="/demo"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-5 text-sm font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
            >
              {lang === "hinglish" ? "Demo dekhein" : "Open Demo"}
              <IconArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <p className="mt-6 text-xs text-[#78716C]">
            {lang === "hinglish" ? "Madad chahiye?" : "Need help?"}{" "}
            <a
              href={getSupportMailtoUrl("SeatSetu Help")}
              className="font-semibold text-[#115E59] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
