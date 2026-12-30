"use client";

import React from "react";
import { useLanguage } from "./LanguageProvider";

interface LanguageToggleProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export function LanguageToggle({
  compact = false,
  fullWidth = false,
}: LanguageToggleProps) {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t.common.languageSwitchAria}
      className={`inline-flex shrink-0 items-center rounded-lg border border-[#E7E2D9] bg-[#F4EFE6] p-0.5 ${
        fullWidth ? "w-full" : ""
      }`}
    >
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        aria-label={t.common.switchToEnglish}
        className={`inline-flex items-center justify-center rounded-md font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 ${
          fullWidth ? "flex-1 py-2 text-xs" : compact ? "min-h-[32px] px-2.5 text-[11px]" : "min-h-[34px] px-2.5 text-xs"
        } ${
          lang === "en"
            ? "bg-white text-[#1C1917] shadow-xs ring-1 ring-[#E7E2D9]"
            : "text-[#57534E] hover:text-[#1C1917]"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("hinglish")}
        aria-pressed={lang === "hinglish"}
        aria-label={t.common.switchToHinglish}
        className={`inline-flex items-center justify-center rounded-md font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 ${
          fullWidth ? "flex-1 py-2 text-xs" : compact ? "min-h-[32px] px-2.5 text-[11px]" : "min-h-[34px] px-2.5 text-xs"
        } ${
          lang === "hinglish"
            ? "bg-white text-[#1C1917] shadow-xs ring-1 ring-[#E7E2D9]"
            : "text-[#57534E] hover:text-[#1C1917]"
        }`}
      >
        Hinglish
      </button>
    </div>
  );
}
