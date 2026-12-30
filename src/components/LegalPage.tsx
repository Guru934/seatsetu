"use client";

import React from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { SUPPORT_EMAIL, getSupportMailtoUrl } from "@/lib/support";

interface LegalPageProps {
  kind: "privacy" | "terms";
}

export function LegalPage({ kind }: LegalPageProps) {
  const { lang } = useLanguage();
  const isPrivacy = kind === "privacy";

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 text-[#1C1917] sm:py-10">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8 flex items-center justify-between gap-3">
          <Link href="/">
            <Logo />
          </Link>
          <LanguageToggle compact />
        </header>

        <article className="rounded-2xl border border-[#E7E2D9] bg-white p-6 shadow-[0_6px_24px_rgba(28,25,23,0.04)] sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#115E59]">
            <Link href="/terms" className={!isPrivacy ? "underline" : "text-[#57534E] hover:text-[#115E59]"}>
              Terms
            </Link>
            <span className="text-[#D6CFC2]">·</span>
            <Link href="/privacy" className={isPrivacy ? "underline" : "text-[#57534E] hover:text-[#115E59]"}>
              Privacy
            </Link>
          </div>

          <h1 className="font-display mt-3 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
            {isPrivacy
              ? lang === "hinglish"
                ? "Privacy Policy"
                : "Privacy Policy"
              : lang === "hinglish"
              ? "Terms of Use"
              : "Terms of Use"}
          </h1>
          <p className="mt-1 text-xs text-[#78716C]">
            SeatSetu by Gps Labs · {lang === "hinglish" ? "Aakhri update" : "Last updated"}: Dec 2026
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#44403C]">
            <section>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {lang === "hinglish" ? "1. Hum kya data lete hain" : "1. What data we collect"}
              </h2>
              <p className="mt-1.5">
                {lang === "hinglish"
                  ? "Library owner ka naam, email, library ka naam/area, shifts, seat layout, aur owner dwara add kiya gaya students ka data (naam, mobile number, seat, fee, attendance aur exam target). Yeh data sirf aapki library chalane aur records rakhne ke liye use hota hai — hum ise kisi ko bechte nahi hain."
                  : "We collect the library owner's name, email, library name/area, shift and seat layout, and the student records added by the owner (name, mobile number, seat, fees, attendance, and exam target). This data is used solely to run your library and is never sold."}
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {lang === "hinglish" ? "2. Payment — Manual UPI" : "2. Payments — Manual UPI"}
              </h2>
              <p className="mt-1.5">
                {lang === "hinglish"
                  ? "SeatSetu ka subscription aur student fees dono manual UPI se hote hain. Hum aapka UPI PIN, bank password ya card details kabhi nahi lete ya store karte. Payment verify hone ke baad subscription active hota hai."
                  : "Both SeatSetu subscriptions and student fee payments use manual UPI. We never ask for or store your UPI PIN, bank credentials, or card details. Subscriptions are activated after manual payment verification."}
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {lang === "hinglish" ? "3. Owner ki zimmedari" : "3. Owner responsibility"}
              </h2>
              <p className="mt-1.5">
                {lang === "hinglish"
                  ? "Aapke account ka password surakshit rakhna aur sirf bharosemand staff ko access dena aapki zimmedari hai. Demo data sirf dekhne ke liye hai; real library ke liye apna account banayein."
                  : "You are responsible for keeping your password secure and granting staff access only to trusted team members. Demo mode is for preview only; create your own account for real library records."}
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {lang === "hinglish" ? "4. Data delete ya support" : "4. Data deletion & support"}
              </h2>
              <p className="mt-1.5">
                {lang === "hinglish"
                  ? "Agar aapko apna account ya data export/delete karwana hai ya koi sawal hai, to hume email karein: "
                  : "If you want to export or delete your account/data, or have any questions, contact us at: "}
                <a
                  href={getSupportMailtoUrl("SeatSetu Privacy / Terms")}
                  className="font-semibold text-[#115E59] hover:underline"
                >
                  {SUPPORT_EMAIL}
                </a>
                .
              </p>
            </section>
          </div>

          <div className="mt-8 flex flex-wrap gap-3 border-t border-[#E7E2D9] pt-5">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D6CFC2] px-4 text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
            >
              {lang === "hinglish" ? "← Home" : "← Back Home"}
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {lang === "hinglish" ? "Login / Signup" : "Sign In / Sign Up"}
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
