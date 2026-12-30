"use client";

import React, { useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconPlus,
  IconSparkle,
  IconTrash,
  IconWhatsApp,
} from "@/components/Icons";
import { getBestSeatSuggestion } from "@/lib/auto-assign";
import { formatDateShort, formatINR, todayISO } from "@/lib/date";
import {
  cleanPhoneForWhatsApp,
  FreeSeatOption,
  getAllFreeSeatRefsForShift,
  getShiftDefaultFee,
  getShiftLabel,
  getShiftTimeRange,
} from "@/lib/seat-utils";
import { formatSuggestionReason } from "@/lib/suggestion-text";
import {
  AppState,
  EXAM_TARGETS,
  ExamTarget,
  Gender,
  Shift,
  WaitingEntry,
} from "@/lib/types";

interface WaitingListViewProps {
  state: AppState;
  onAddWaiting: (entry: Omit<WaitingEntry, "id">) => void;
  onRemoveWaiting: (id: string) => void;
  onAssignWaiting: (
    entry: WaitingEntry,
    blockId: string,
    seatNumber: number
  ) => void;
}

export function WaitingListView({
  state,
  onAddWaiting,
  onRemoveWaiting,
  onAssignWaiting,
}: WaitingListViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students, waitingList } = state;
  const [modalOpen, setModalOpen] = useState(false);

  const defaultShift: Shift = settings.shifts[0]?.id ?? "morning";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredShift, setPreferredShift] = useState<Shift>(defaultShift);
  const [examTarget, setExamTarget] = useState<ExamTarget>("BPSC");
  const [budgetFee, setBudgetFee] = useState(
    String(getShiftDefaultFee(settings, defaultShift))
  );
  const [gender, setGender] = useState<Gender | "">("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const freeByShift: Record<Shift, FreeSeatOption[]> = {
    morning: getAllFreeSeatRefsForShift(settings, students, "morning"),
    evening: getAllFreeSeatRefsForShift(settings, students, "evening"),
    full_day: getAllFreeSeatRefsForShift(settings, students, "full_day"),
  };

  const suggestedIds = new Set<string>();
  settings.shifts.forEach((sh) => {
    if (freeByShift[sh.id].length > 0) {
      const next = waitingList.find((w) => w.preferredShift === sh.id);
      if (next) suggestedIds.add(next.id);
    }
  });

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    const fee = Number(budgetFee);
    if (!name.trim()) {
      setError(t.waiting.errName);
      return;
    }
    if (cleanPhone.length < 10) {
      setError(t.waiting.errPhone);
      return;
    }
    if (!Number.isFinite(fee) || fee <= 0) {
      setError(t.waiting.errFee);
      return;
    }
    onAddWaiting({
      name: name.trim(),
      phone: cleanPhone.slice(-10),
      preferredShift,
      examTarget,
      requestedDate: todayISO(),
      budgetFee: Math.round(fee),
      gender: gender || undefined,
      notes: notes.trim() || undefined,
    });
    setName("");
    setPhone("");
    setGender("");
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
            {t.waiting.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">{t.waiting.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            const firstSh = settings.shifts[0]?.id ?? "morning";
            setPreferredShift(firstSh);
            setBudgetFee(String(getShiftDefaultFee(settings, firstSh)));
            setModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          <IconPlus className="h-4 w-4" />
          {t.waiting.addBtn}
        </button>
      </div>

      {/* Live Free Seat Strip */}
      <div
        className={`grid gap-2.5 sm:gap-4 ${
          settings.shifts.length === 1
            ? "grid-cols-1"
            : settings.shifts.length === 2
            ? "grid-cols-2"
            : "grid-cols-3"
        }`}
      >
        {settings.shifts.map((sh) => {
          const count = freeByShift[sh.id].length;
          return (
            <div
              key={sh.id}
              className={`rounded-2xl border p-3.5 ${
                count > 0
                  ? "border-emerald-200 bg-[#EFFAF5]"
                  : "border-[#E7E2D9] bg-white"
              }`}
            >
              <p className="text-xs font-semibold text-[#1C1917]">{sh.name}</p>
              <p
                className={`font-display mt-1 text-lg font-semibold ${
                  count > 0 ? "text-[#065F46]" : "text-[#57534E]"
                }`}
              >
                {count} {t.common.free}
              </p>
            </div>
          );
        })}
      </div>

      {/* List */}
      {waitingList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6CFC2] bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#1C1917]">
            {t.waiting.emptyTitle}
          </p>
          <p className="mt-1 text-sm text-[#57534E]">{t.waiting.emptySub}</p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 min-h-[42px] rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {t.waiting.addFirst}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {waitingList.map((entry, idx) => {
            const bestSuggestion = getBestSeatSuggestion(
              {
                shift: entry.preferredShift,
                gender: entry.gender,
                examTarget: entry.examTarget,
                notes: entry.notes,
              },
              settings,
              students
            );
            const firstFree = bestSuggestion ?? freeByShift[entry.preferredShift][0];
            const isSuggested = suggestedIds.has(entry.id) && Boolean(firstFree);
            const firstLabel = firstFree
              ? settings.blocks.length > 1
                ? `${firstFree.blockName} · ${firstFree.displayLabel}`
                : firstFree.displayLabel
              : "";
            const shiftName = getShiftLabel(settings, entry.preferredShift);
            const waText =
              lang === "hinglish"
                ? `Namaste ${entry.name} ji, ${settings.libraryName} se update: Aapke preferred ${shiftName} shift me Seat ${firstLabel} available hai. Kya hum aapke naam reserve kar dein?`
                : `Hello ${entry.name}, update from ${settings.libraryName}: Seat ${firstLabel} is now open for your preferred ${shiftName} shift. Would you like us to reserve it for you?`;
            const waUrl = `https://wa.me/${cleanPhoneForWhatsApp(entry.phone)}?text=${encodeURIComponent(waText)}`;

            return (
              <div
                key={entry.id}
                className={`rounded-2xl border p-4 transition ${
                  isSuggested
                    ? "border-[#D97706] bg-[#FEF6E4]/80 ring-1 ring-[#F3DFB6]"
                    : "border-[#E7E2D9] bg-white"
                }`}
              >
                {isSuggested && (
                  <div className="mb-2.5 inline-flex items-center gap-1 rounded-full bg-[#B45309] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    <IconSparkle className="h-3 w-3" />
                    {t.waiting.suggestedBadge(firstLabel, shiftName)}
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#57534E]">
                        #{idx + 1}
                      </span>
                      <h3 className="text-sm font-semibold text-[#1C1917]">
                        {entry.name}
                      </h3>
                      <span className="rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-2 py-0.5 text-[11px] font-semibold text-[#115E59]">
                        {entry.examTarget}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#57534E]">
                      +91 {entry.phone} · {t.waiting.preferred}:{" "}
                      <span className="font-semibold text-[#1C1917]">
                        {shiftName}
                      </span>{" "}
                      · {t.waiting.budget} {formatINR(entry.budgetFee)} ·{" "}
                      {t.waiting.added} {formatDateShort(entry.requestedDate)}
                    </p>
                    {entry.notes && (
                      <p className="mt-1 text-xs italic text-[#57534E]">
                        “{entry.notes}”
                      </p>
                    )}
                    {bestSuggestion && bestSuggestion.reasons.length > 0 && (
                      <p className="mt-1 inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EEF6F4] px-2 py-0.5 text-[10px] font-medium text-teal-800">
                        <IconSparkle className="h-3 w-3 shrink-0" />
                        <span>
                          {t.common.seat} {bestSuggestion.displayLabel} ·{" "}
                          {formatSuggestionReason(t, bestSuggestion.reasons[0])}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {firstFree && (
                      <button
                        type="button"
                        onClick={() =>
                          onAssignWaiting(
                            entry,
                            firstFree.blockId,
                            firstFree.seatNumber
                          )
                        }
                        className="min-h-[40px] rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                      >
                        {t.waiting.assignSeat(firstFree.displayLabel)}
                      </button>
                    )}
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#EFFAF5] px-3 text-xs font-semibold text-[#065F46] hover:bg-emerald-100"
                    >
                      <IconWhatsApp className="h-3.5 w-3.5" />
                      {t.waiting.message}
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveWaiting(entry.id)}
                      aria-label={t.waiting.removeAria}
                      className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-[#FDF0F2]"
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

      {/* Add Waiting Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t.waiting.modalTitle}
        subtitle={t.waiting.modalSubtitle}
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-[#FDF0F2] px-3.5 py-2 text-sm text-[#881337]">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.waiting.fullName}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.waiting.fullNamePlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.waiting.whatsappPhone}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.waiting.phonePlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.waiting.preferredShift}
              </label>
              <select
                value={preferredShift}
                onChange={(e) => {
                  const sh = e.target.value as Shift;
                  setPreferredShift(sh);
                  setBudgetFee(String(getShiftDefaultFee(settings, sh)));
                }}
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
                {t.waiting.examTarget}
              </label>
              <select
                value={examTarget}
                onChange={(e) => setExamTarget(e.target.value as ExamTarget)}
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              >
                {EXAM_TARGETS.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.waiting.budgetFee}
              </label>
              <input
                type="number"
                min={100}
                step={50}
                value={budgetFee}
                onChange={(e) => setBudgetFee(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.gender.label}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender | "")}
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              >
                <option value="">{t.gender.unspecified}</option>
                <option value="male">{t.gender.male}</option>
                <option value="female">{t.gender.female}</option>
                <option value="other">{t.gender.other}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.waiting.notes}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.waiting.notesPlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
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
              {t.waiting.submit}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
