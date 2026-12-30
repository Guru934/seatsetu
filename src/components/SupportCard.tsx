"use client";

import React from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconMail,
  IconSparkle,
  IconWhatsApp,
} from "@/components/Icons";
import {
  getSupportFaqs,
  getSupportMailtoUrl,
  getSupportWhatsAppUrl,
  SUPPORT_EMAIL,
} from "@/lib/support";

interface SupportCardProps {
  libraryName?: string;
  userEmail?: string;
  compact?: boolean;
  onOpenBilling?: () => void;
  showFaqs?: boolean;
}

export function SupportCard({
  libraryName,
  userEmail,
  compact = false,
  onOpenBilling,
  showFaqs = false,
}: SupportCardProps) {
  const { lang } = useLanguage();
  const waUrl = getSupportWhatsAppUrl(lang, "support", {
    libraryName,
    email: userEmail,
  });
  const mailUrl = getSupportMailtoUrl(
    libraryName ? `SeatSetu Support — ${libraryName}` : "SeatSetu Support",
    userEmail ? `Account: ${userEmail}\n\n` : undefined
  );
  const faqs = showFaqs ? getSupportFaqs(lang).slice(0, 3) : [];

  return (
    <section
      className={`rounded-2xl border border-[#E7E2D9] bg-white ${
        compact ? "p-4" : "p-4 sm:p-5"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#1C1917]">
            {lang === "hinglish" ? "Support & Help" : "Support & Help"}
          </h2>
          <p className="mt-0.5 text-xs text-[#57534E]">
            {lang === "hinglish"
              ? "Setup, seat map, ya plan renewal me madad chahiye? Gps Labs team se seedhe baat karein."
              : "Need help with setup, seat maps, or plan renewal? Reach the Gps Labs team directly."}
          </p>
        </div>
        {onOpenBilling && (
          <button
            type="button"
            onClick={onOpenBilling}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3.5 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
          >
            <IconSparkle className="h-3.5 w-3.5" />
            {lang === "hinglish" ? "Plan & Billing" : "Plan & Billing"}
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59]"
        >
          <IconWhatsApp className="h-4.5 w-4.5 shrink-0" />
          <span>
            {lang === "hinglish"
              ? "WhatsApp par message karein"
              : "Chat on WhatsApp"}
          </span>
        </a>
        <a
          href={mailUrl}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#1C1917] transition hover:bg-[#F4EFE6] sm:text-sm"
        >
          <IconMail className="h-4 w-4 shrink-0 text-teal-800" />
          <span className="truncate">{SUPPORT_EMAIL}</span>
        </a>
      </div>

      {showFaqs && faqs.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-[#E7E2D9] pt-4">
          {faqs.map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-[#EFEAE0] bg-[#FAF7F2]/70 p-3"
            >
              <p className="text-xs font-semibold text-[#1C1917]">{item.q}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
