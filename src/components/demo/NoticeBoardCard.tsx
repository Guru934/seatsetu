"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconCheck, IconMegaphone, IconX } from "@/components/Icons";
import { formatDateShort } from "@/lib/date";
import { LibrarySettings } from "@/lib/types";

interface NoticeBoardCardProps {
  settings: LibrarySettings;
  onUpdateSettings: (next: LibrarySettings, toastMessage?: string) => void;
  compact?: boolean;
}

export function NoticeBoardCard({
  settings,
  onUpdateSettings,
  compact = false,
}: NoticeBoardCardProps) {
  const { lang } = useLanguage();
  const isHi = lang === "hinglish";

  const activeNotice = settings.noticeText?.trim() || "";
  const activeDate = settings.noticeUpdatedAt
    ? formatDateShort(settings.noticeUpdatedAt.slice(0, 10))
    : "";

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(activeNotice);

  useEffect(() => {
    setDraft(activeNotice);
  }, [activeNotice]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) {
      handleClear();
      return;
    }
    onUpdateSettings(
      {
        ...settings,
        noticeText: cleaned,
        noticeUpdatedAt: new Date().toISOString(),
      },
      isHi ? "Notice student portal par dikhega." : "Notice published to student portal."
    );
    setEditing(false);
  }

  function handleClear() {
    onUpdateSettings(
      {
        ...settings,
        noticeText: undefined,
        noticeUpdatedAt: undefined,
      },
      isHi ? "Notice hata diya gaya." : "Notice removed."
    );
    setDraft("");
    setEditing(false);
  }

  return (
    <section
      className={`rounded-2xl border border-[#F3DFB6] bg-[#FEF9EC] ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#92400E]">
            <IconMegaphone className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[#78350F]">
                {isHi ? "Student Notice Board" : "Student Notice Board"}
              </h2>
              {activeNotice && activeDate && (
                <span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-[10px] font-semibold text-[#78350F]">
                  {activeDate}
                </span>
              )}
            </div>
            {!editing && (
              <p className="mt-0.5 text-xs text-[#92400E]">
                {activeNotice
                  ? activeNotice
                  : isHi
                  ? "Abhi koi notice nahi hai. Holiday ya zaruri update likhein — sab students ke portal par dikhega."
                  : "No active notice. Post a holiday or update — it shows on every student's portal."}
              </p>
            )}
          </div>
        </div>

        {!editing && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDraft(activeNotice);
                setEditing(true);
              }}
              className="min-h-[34px] whitespace-nowrap rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-[#78350F] transition hover:bg-amber-50"
            >
              {activeNotice
                ? isHi
                  ? "Badlein"
                  : "Edit"
                : isHi
                ? "+ Notice likhein"
                : "+ Post notice"}
            </button>
            {activeNotice && (
              <button
                type="button"
                onClick={handleClear}
                aria-label={isHi ? "Notice band karein" : "Remove notice"}
                title={isHi ? "Notice band karein" : "Remove notice"}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-amber-300 bg-white text-[#92400E] transition hover:bg-rose-50 hover:text-rose-700"
              >
                <IconX className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {editing && (
        <form onSubmit={handleSave} className="mt-3 space-y-2.5">
          <textarea
            rows={2}
            maxLength={240}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isHi
                ? "e.g. Kal Sunday library subah 8 baje khulegi. Hall A me cleaning hogi."
                : "e.g. Library opens at 8 AM tomorrow (Sunday). Cleaning in Hall A."
            }
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-[#1C1917] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 sm:text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#92400E]">
              {draft.length}/240 ·{" "}
              {isHi
                ? "Ek samay par ek notice active rehta hai"
                : "One active notice at a time"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(activeNotice);
                  setEditing(false);
                }}
                className="min-h-[34px] rounded-lg border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C]"
              >
                {isHi ? "Cancel" : "Cancel"}
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                <IconCheck className="h-3.5 w-3.5" />
                {isHi ? "Notice lagayein" : "Publish"}
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
