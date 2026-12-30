"use client";

import React from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import { IconWhatsApp } from "@/components/Icons";
import {
  cleanPhoneForWhatsApp,
  renderWhatsAppMessage,
} from "@/lib/seat-utils";
import { LibrarySettings, Student } from "@/lib/types";

interface WhatsAppPreviewModalProps {
  student: Student | null;
  settings: LibrarySettings;
  onClose: () => void;
}

export function WhatsAppPreviewModal({
  student,
  settings,
  onClose,
}: WhatsAppPreviewModalProps) {
  const { lang } = useLanguage();

  const message = student
    ? renderWhatsAppMessage(student, settings, undefined, { lang })
    : "";
  const waUrl = student
    ? `https://wa.me/${cleanPhoneForWhatsApp(student.phone)}?text=${encodeURIComponent(message)}`
    : "#";

  return (
    <Modal
      open={student !== null}
      onClose={onClose}
      title={
        lang === "hinglish"
          ? "WhatsApp message preview"
          : "WhatsApp message preview"
      }
      subtitle={
        student
          ? lang === "hinglish"
            ? `${student.name} (+91 ${student.phone}) ko bhejne se pehle padh lein`
            : `Review before sending to ${student.name} (+91 ${student.phone})`
          : undefined
      }
      maxWidthClass="max-w-md"
    >
      {student && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-[#EFFAF5] p-4">
            <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#064E3B] sm:text-sm">
              {message}
            </p>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {lang === "hinglish" ? "Band karein" : "Cancel"}
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <IconWhatsApp className="h-4 w-4" />
              {lang === "hinglish" ? "WhatsApp kholein" : "Open WhatsApp"}
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
}
