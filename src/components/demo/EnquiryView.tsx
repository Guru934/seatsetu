"use client";

import React, { useRef, useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconPhone,
  IconPlus,
  IconTrash,
  IconWhatsApp,
} from "@/components/Icons";
import { formatDateShort, todayISO } from "@/lib/date";
import {
  cleanPhoneForWhatsApp,
  getPhoneCallUrl,
  getShiftDefaultFee,
  getShiftLabel,
  getShiftTimeRange,
} from "@/lib/seat-utils";
import { AppState, Shift, WaitingEntry } from "@/lib/types";

interface EnquiryViewProps {
  state: AppState;
  onAddEnquiry: (entry: Omit<WaitingEntry, "id">) => void;
  onRemoveEnquiry: (id: string) => void;
  onStartAdmission: (entry: WaitingEntry) => void;
}

export function EnquiryView({
  state,
  onAddEnquiry,
  onRemoveEnquiry,
  onStartAdmission,
}: EnquiryViewProps) {
  const { t, lang } = useLanguage();
  const isHi = lang === "hinglish";
  const { settings, waitingList: enquiries } = state;

  const [modalOpen, setModalOpen] = useState(false);
  const defaultShift: Shift = settings.shifts[0]?.id ?? "morning";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredShift, setPreferredShift] = useState<Shift>(defaultShift);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  function showError(msg: string) {
    setError(msg);
    window.setTimeout(() => {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 30);
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    if (!name.trim()) {
      showError(isHi ? "Naam daalein." : "Please enter a name.");
      return;
    }
    if (cleanPhone.length < 10) {
      showError(
        isHi
          ? "10 digit mobile number daalein."
          : "Please enter a valid 10-digit mobile number."
      );
      return;
    }
    onAddEnquiry({
      name: name.trim(),
      phone: cleanPhone.slice(-10),
      preferredShift,
      examTarget: "Other",
      requestedDate: todayISO(),
      budgetFee: getShiftDefaultFee(settings, preferredShift),
      notes: notes.trim() || undefined,
    });
    setName("");
    setPhone("");
    setNotes("");
    setError(null);
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {isHi ? "Enquiry Register" : "Enquiry Register"}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {isHi
              ? "Jo student pooch-taach kare use note karein — Call, WhatsApp ya seedha admission karein."
              : "Quick log of prospective students — Call, WhatsApp, or admit in one tap."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setPreferredShift(settings.shifts[0]?.id ?? "morning");
            setModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          <IconPlus className="h-4 w-4" />
          {isHi ? "Enquiry jodein" : "Add enquiry"}
        </button>
      </div>

      {/* Enquiry list */}
      {enquiries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6CFC2] bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#1C1917]">
            {isHi ? "Abhi koi enquiry nahi hai" : "No enquiries yet"}
          </p>
          <p className="mt-1 text-sm text-[#57534E]">
            {isHi
              ? "Naye call ya walk-in student ko yahan note karein."
              : "Log walk-in or phone enquiries here so you can follow up fast."}
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 min-h-[42px] rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {isHi ? "Pehli enquiry jodein" : "Add first enquiry"}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {enquiries.map((entry) => {
            const shiftName = getShiftLabel(settings, entry.preferredShift);
            const waText = isHi
              ? `Namaste ${entry.name} ji, ${settings.libraryName} se baat kar rahe hain. Aapne ${shiftName} shift ke liye enquiry ki thi — kya aap aaj seat dekhna chahenge?`
              : `Hello ${entry.name}, following up from ${settings.libraryName} about your ${shiftName} shift enquiry. Would you like to visit and confirm a seat today?`;
            const waUrl = `https://wa.me/${cleanPhoneForWhatsApp(entry.phone)}?text=${encodeURIComponent(waText)}`;

            return (
              <div
                key={entry.id}
                className="rounded-2xl border border-[#E7E2D9] bg-white p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#1C1917]">
                        {entry.name}
                      </h3>
                      <span className="rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#115E59]">
                        {shiftName}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#57534E]">
                      +91 {entry.phone} · {formatDateShort(entry.requestedDate)}
                    </p>
                    {entry.notes && (
                      <p className="mt-1 text-xs text-[#44403C]">
                        {entry.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-nowrap items-center gap-1.5">
                    <a
                      href={getPhoneCallUrl(entry.phone)}
                      className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#D6CFC2] bg-white px-2.5 text-xs font-semibold text-[#1C1917] hover:bg-[#FAF7F2]"
                    >
                      <IconPhone className="h-3.5 w-3.5 shrink-0" />
                      Call
                    </a>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-emerald-200 bg-[#EFFAF5] px-2.5 text-xs font-semibold text-[#065F46] hover:bg-emerald-100"
                    >
                      <IconWhatsApp className="h-3.5 w-3.5 shrink-0" />
                      <span className="sm:hidden">WA</span>
                      <span className="hidden sm:inline">WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onStartAdmission(entry)}
                      className="min-h-[40px] flex-1 whitespace-nowrap rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 sm:flex-none sm:px-3.5"
                    >
                      <span className="sm:hidden">
                        {isHi ? "Admission" : "Admit"}
                      </span>
                      <span className="hidden sm:inline">
                        {isHi ? "Admission karein" : "Admit student"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveEnquiry(entry.id)}
                      aria-label={isHi ? "Enquiry hatayein" : "Delete enquiry"}
                      className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-[#FDF0F2]"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Enquiry Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isHi ? "Nayi Enquiry" : "New Enquiry"}
        subtitle={
          isHi
            ? "Sirf naam, mobile, shift pasand aur optional note"
            : "Name, mobile, preferred shift, and optional note"
        }
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {error && (
            <div
              ref={errorRef}
              className="rounded-xl border border-rose-200 bg-[#FDF0F2] px-3.5 py-2 text-sm text-[#881337]"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {isHi ? "Naam *" : "Name *"}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isHi ? "Student ka naam" : "Student name"}
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {isHi ? "Mobile *" : "Mobile *"}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9835012345"
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {isHi ? "Shift pasand" : "Preferred shift"}
            </label>
            <select
              value={preferredShift}
              onChange={(e) => setPreferredShift(e.target.value as Shift)}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            >
              {settings.shifts.map((sh) => (
                <option key={sh.id} value={sh.id}>
                  {sh.name} ({getShiftTimeRange(settings, sh.id)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {isHi ? "Note (optional)" : "Note (optional)"}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isHi
                  ? "Jaise: Monday ko aayenge, AC row chahiye..."
                  : "e.g. Visiting Monday, prefers AC row..."
              }
              className="w-full rounded-xl border border-[#D6CFC2] bg-white px-3 py-2 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#E7E2D9] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#D6CFC2] px-4 text-sm font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {isHi ? "Enquiry save karein" : "Save enquiry"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
