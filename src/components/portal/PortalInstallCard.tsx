"use client";

import React, { useState } from "react";
import { IconShare, IconSmartphone, IconX } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { usePwa } from "@/components/PwaProvider";

interface PortalInstallCardProps {
  onDismiss: () => void;
}

export function PortalInstallCard({ onDismiss }: PortalInstallCardProps) {
  const { lang } = useLanguage();
  const isHi = lang === "hinglish";
  const { isInstalled, canInstall, isIos, triggerInstall } = usePwa();
  const [showFallbackSteps, setShowFallbackSteps] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleInstallClick() {
    if (canInstall) {
      setInstalling(true);
      try {
        const accepted = await triggerInstall();
        if (!accepted) {
          setShowFallbackSteps(true);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowFallbackSteps((v) => !v);
  }

  return (
    <div className="rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-4 text-[#134E4A]">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <IconSmartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#115E59]">
              {isHi
                ? "Home screen par add karein"
                : "Add Portal to Home Screen"}
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#134E4A]/90">
              {isHi
                ? "Icon se seedha aapka hi portal ek tap me khulega."
                : "Opens your personal study portal directly in one tap."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={isHi ? "Band karein" : "Dismiss"}
          className="shrink-0 rounded-lg p-1 text-[#115E59]/70 transition hover:bg-white/60 hover:text-[#115E59]"
        >
          <IconX className="h-4 w-4" />
        </button>
      </div>

      {isIos ? (
        <div className="mt-3 rounded-xl border border-[#CCE3DF] bg-white px-3 py-2.5 text-xs text-[#1C1917]">
          <p className="font-semibold text-[#115E59]">
            {isHi
              ? "iPhone par add karne ka tareeka:"
              : "How to add on iPhone:"}
          </p>
          <ol className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[#44403C]">
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-teal-800">1.</span>
              <span className="inline-flex flex-wrap items-center gap-1">
                {isHi ? "Safari me neeche" : "Tap the"}
                <IconShare className="inline h-3.5 w-3.5 text-teal-700" />
                <strong>Share</strong>{" "}
                {isHi ? "button dabayein" : "button in Safari"}
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-teal-800">2.</span>
              <span>
                {isHi ? (
                  <>
                    <strong>Add to Home Screen</strong> chunein
                  </>
                ) : (
                  <>
                    Select <strong>Add to Home Screen</strong>
                  </>
                )}
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-teal-800">3.</span>
              <span>
                {isHi ? "Upar right me" : "Tap"}{" "}
                <strong>Add</strong> {isHi ? "par tap karein" : "in top right"}
              </span>
            </li>
          </ol>
          <p className="mt-2 text-[10px] text-[#78716C]">
            {isHi
              ? "iPhone par auto-install button nahi chalta — upar ke 3 steps se icon add ho jayega."
              : "iPhone Safari does not support a one-tap install button — follow the 3 steps above."}
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstallClick()}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            <IconSmartphone className="h-4 w-4" />
            {installing
              ? isHi
                ? "Add ho raha hai..."
                : "Installing..."
              : canInstall
              ? isHi
                ? "Ek tap me Home screen par add karein"
                : "Add to Home Screen"
              : isHi
              ? "Home screen par add karne ke steps dekhein"
              : "How to add to Home Screen"}
          </button>

          {(!canInstall || showFallbackSteps) && (
            <p className="rounded-xl border border-[#CCE3DF] bg-white px-3 py-2 text-[11px] leading-relaxed text-[#44403C]">
              {isHi
                ? "Browser menu (⋮) → \"Add to Home screen\" ya \"Install app\" dabayein. WhatsApp ke andar khula ho to pehle \"Open in Chrome\" karein."
                : "Open browser menu (⋮) → tap \"Add to Home screen\" or \"Install app\". If opened inside WhatsApp, choose \"Open in Chrome\" first."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
