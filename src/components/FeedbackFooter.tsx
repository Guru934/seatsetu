"use client";

import React from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { SUPPORT_EMAIL, getSupportMailtoUrl } from "@/lib/support";

interface FeedbackFooterProps {
  compact?: boolean;
  subject?: string;
}

export function FeedbackFooter({
  compact = false,
  subject = "SeatSetu Feedback",
}: FeedbackFooterProps) {
  const { lang } = useLanguage();
  const mailtoUrl = getSupportMailtoUrl(subject);

  return (
    <footer
      className={`text-center text-[#78716C] ${
        compact ? "pt-1 text-[11px] leading-relaxed" : "pt-3 text-xs leading-relaxed"
      }`}
    >
      {lang === "hinglish" ? (
        <>
          Koi dikkat ya suggestion?{" "}
          <a
            href={mailtoUrl}
            className="font-medium text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-900"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          par likhein
        </>
      ) : (
        <>
          Any issue or suggestion? Write to{" "}
          <a
            href={mailtoUrl}
            className="font-medium text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-900"
          >
            {SUPPORT_EMAIL}
          </a>
        </>
      )}
    </footer>
  );
}
