"use client";

import React from "react";
import { IconCheck, IconStar, IconX } from "@/components/Icons";
import { Language } from "@/lib/types";

interface GoogleReviewCardProps {
  reviewUrl: string;
  lang: Language;
  onReviewLinkClick: () => void;
  onAlreadyReviewed: () => void;
  onDismiss: () => void;
}

export function GoogleReviewCard({
  reviewUrl,
  lang,
  onReviewLinkClick,
  onAlreadyReviewed,
  onDismiss,
}: GoogleReviewCardProps) {
  return (
    <div className="rounded-2xl border border-[#F3DFB6] bg-[#FEF9EC] p-3.5 text-xs">
      <div className="flex items-start justify-between gap-2.5">
        <a
          href={reviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onReviewLinkClick}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-[#78350F] hover:text-[#451A03]"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <IconStar className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold leading-snug">
              {lang === "hinglish"
                ? "Library pasand aayi? Google par review dein"
                : "Enjoying the library? Leave a Google review"}
            </span>
            <span className="mt-0.5 inline-block text-[11px] font-medium text-[#92400E] underline underline-offset-2">
              {lang === "hinglish" ? "Review likhein →" : "Write a review →"}
            </span>
          </span>
        </a>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={lang === "hinglish" ? "Band karein" : "Dismiss"}
          className="shrink-0 rounded-lg p-1.5 text-[#92400E] hover:bg-amber-200/60"
        >
          <IconX className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2.5 flex flex-wrap justify-end border-t border-[#F3DFB6]/80 pt-2">
        <button
          type="button"
          onClick={onAlreadyReviewed}
          className="inline-flex min-h-[34px] max-w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5C98E] bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-[#78350F] transition hover:bg-white"
        >
          <IconCheck className="h-3.5 w-3.5 shrink-0 text-[#92400E]" />
          <span className="whitespace-normal text-left">
            {lang === "hinglish" ? "Review de diya hai" : "I already reviewed"}
          </span>
        </button>
      </div>
    </div>
  );
}
