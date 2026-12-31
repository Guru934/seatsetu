"use client";

import React, { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconCheck, IconRefresh, IconWhatsApp } from "@/components/Icons";
import { addDays, todayISO } from "@/lib/date";
import {
  DEFAULT_WHATSAPP_TEMPLATE,
  renderWhatsAppMessage,
  WHATSAPP_PLACEHOLDERS,
} from "@/lib/seat-utils";
import { LibrarySettings, Student } from "@/lib/types";

interface WhatsAppTemplateCardProps {
  settings: LibrarySettings;
  sampleStudent?: Student;
  onSaveTemplate: (template: string) => void;
}

export function WhatsAppTemplateCard({
  settings,
  sampleStudent,
  onSaveTemplate,
}: WhatsAppTemplateCardProps) {
  const { t, lang } = useLanguage();
  const [template, setTemplate] = useState(
    settings.whatsappTemplate?.trim() || DEFAULT_WHATSAPP_TEMPLATE
  );
  const [saved, setSaved] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setTemplate(settings.whatsappTemplate?.trim() || DEFAULT_WHATSAPP_TEMPLATE);
  }, [settings.whatsappTemplate]);

  const previewStudent: Student = sampleStudent ?? {
    id: "preview",
    name: "Aman Kumar",
    phone: "9835011201",
    blockId: settings.blocks[0]?.id ?? "block-1",
    seatNumber: settings.blocks[0]?.seatStart ?? 1,
    seatId: `${settings.blocks[0]?.id ?? "block-1"}:${settings.blocks[0]?.seatStart ?? 1}`,
    shift: "morning",
    monthlyFee: 600,
    joinDate: addDays(todayISO(), -30),
    feeDueDate: todayISO(),
    examTarget: "BPSC",
    portalToken: "demo-token-st-1",
  };

  const previewText = renderWhatsAppMessage(
    previewStudent,
    settings,
    template,
    { lang }
  );

  function insertPlaceholder(placeholder: string) {
    const el = textareaRef.current;
    if (!el) {
      setTemplate((prev) =>
        prev.endsWith(" ") || prev.length === 0
          ? `${prev}${placeholder}`
          : `${prev} ${placeholder}`
      );
      return;
    }
    const start = el.selectionStart ?? template.length;
    const end = el.selectionEnd ?? template.length;
    const before = template.slice(0, start);
    const after = template.slice(end);
    const next = `${before}${placeholder}${after}`;
    const caret = start + placeholder.length;
    setTemplate(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  }

  function handleResetDefault() {
    setTemplate(DEFAULT_WHATSAPP_TEMPLATE);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = template.trim() || DEFAULT_WHATSAPP_TEMPLATE;
    onSaveTemplate(cleaned);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  return (
    <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-[#EFFAF5] text-[#065F46]">
            <IconWhatsApp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.settings.waTitle}
            </h2>
            <p className="text-xs text-[#57534E]">{t.settings.waSub}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetDefault}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D6CFC2] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#44403C] transition hover:bg-[#F4EFE6]"
        >
          <IconRefresh className="h-3.5 w-3.5" />
          {t.settings.waResetDefault}
        </button>
      </div>

      <form onSubmit={handleSave} className="mt-4 space-y-3">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#44403C]">
            {t.settings.waPlaceholders}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {WHATSAPP_PLACEHOLDERS.map((ph) => (
              <button
                key={ph}
                type="button"
                onClick={() => insertPlaceholder(ph)}
                className="min-h-[34px] rounded-lg border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
              >
                {ph}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.settings.waTemplateLabel}
          </label>
          <textarea
            ref={textareaRef}
            rows={4}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            placeholder={DEFAULT_WHATSAPP_TEMPLATE}
            className="w-full rounded-xl border border-[#D6CFC2] bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
          />
        </div>

        <div className="rounded-xl border border-emerald-200 bg-[#EFFAF5] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#065F46]">
            {t.settings.waPreviewLabel}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#064E3B]">
            {previewText}
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            {saved ? (
              <>
                <IconCheck className="h-4 w-4" />
                {t.common.saved}
              </>
            ) : (
              t.settings.waSaveBtn
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
