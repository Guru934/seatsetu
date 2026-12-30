"use client";

import React, { useEffect, useState } from "react";
import { IconCheck, IconRefresh, IconWhatsApp } from "@/components/Icons";
import { todayISO, addDays } from "@/lib/date";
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
  const [template, setTemplate] = useState(
    settings.whatsappTemplate?.trim() || DEFAULT_WHATSAPP_TEMPLATE
  );
  const [saved, setSaved] = useState(false);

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
  };

  const previewText = renderWhatsAppMessage(
    previewStudent,
    settings,
    template
  );

  function insertPlaceholder(placeholder: string) {
    setTemplate((prev) =>
      prev.endsWith(" ") || prev.length === 0
        ? `${prev}${placeholder}`
        : `${prev} ${placeholder}`
    );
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
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <IconWhatsApp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              WhatsApp Reminder Template
            </h2>
            <p className="text-xs text-slate-500">
              Fees page ke sabhi WhatsApp reminders isi message se banenge. UPI ID set ho toh{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">upi://pay</code>{" "}
              link apne aap jud jayega.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetDefault}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
        >
          <IconRefresh className="h-3.5 w-3.5" />
          Reset Default
        </button>
      </div>

      <form onSubmit={handleSave} className="mt-4 space-y-3">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-700">
            Placeholders (tap to insert)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {WHATSAPP_PLACEHOLDERS.map((ph) => (
              <button
                key={ph}
                type="button"
                onClick={() => insertPlaceholder(ph)}
                className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
              >
                {ph}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Message Template (Hinglish / English)
          </label>
          <textarea
            rows={4}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            placeholder={DEFAULT_WHATSAPP_TEMPLATE}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          />
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
            Live Preview
          </p>
          <p className="mt-1 whitespace-pre-wrap break-all text-xs leading-relaxed text-emerald-950">
            {previewText}
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            {saved ? (
              <>
                <IconCheck className="h-4 w-4" />
                Saved
              </>
            ) : (
              "Save Template"
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
