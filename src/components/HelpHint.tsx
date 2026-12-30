"use client";

import React, { useEffect, useState } from "react";
import { IconX } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";

interface HelpHintProps {
  hintKey: string;
  title?: string;
  text: string;
  className?: string;
}

/**
 * Compact, dismissible one-line help hint for first-time discoverability.
 * Once dismissed, it stays hidden via localStorage so screens stay clean.
 */
export function HelpHint({ hintKey, title, text, className = "" }: HelpHintProps) {
  const { lang } = useLanguage();
  const storageKey = `seatsetu_hint_dismissed_${hintKey}`;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) !== "1") {
        setVisible(true);
      }
    } catch {
      setVisible(false);
    }
  }, [storageKey]);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }
  }

  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4]/90 px-3 py-2 text-xs text-[#134E4A] ${className}`}
    >
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[10px] font-bold text-white"
      >
        ?
      </span>
      <p className="min-w-0 flex-1 leading-snug">
        {title && <strong className="font-semibold text-[#115E59]">{title}: </strong>}
        {text}
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label={lang === "hinglish" ? "Hint band karein" : "Dismiss hint"}
        className="shrink-0 rounded-md p-0.5 text-[#115E59]/80 transition hover:bg-white/70 hover:text-[#115E59]"
      >
        <IconX className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
