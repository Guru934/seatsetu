"use client";

import React, { useState } from "react";
import { Modal } from "@/components/Modal";
import {
  IconPlus,
  IconSparkle,
  IconTrash,
  IconWhatsApp,
} from "@/components/Icons";
import { formatDateShort, formatINR, todayISO } from "@/lib/date";
import {
  cleanPhoneForWhatsApp,
  FreeSeatOption,
  getAllFreeSeatRefsForShift,
  getShiftDefaultFee,
  getShiftLabel,
  getShiftTimeRange,
} from "@/lib/seat-utils";
import {
  AppState,
  EXAM_TARGETS,
  ExamTarget,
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
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const freeByShift: Record<Shift, FreeSeatOption[]> = {
    morning: getAllFreeSeatRefsForShift(settings, students, "morning"),
    evening: getAllFreeSeatRefsForShift(settings, students, "evening"),
    full_day: getAllFreeSeatRefsForShift(settings, students, "full_day"),
  };

  // Identify the first (suggested next) waiting student per active shift where a seat is free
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
      setError("Student ka naam daalein.");
      return;
    }
    if (cleanPhone.length < 10) {
      setError("Valid 10-digit phone number daalein.");
      return;
    }
    if (!Number.isFinite(fee) || fee <= 0) {
      setError("Valid budget fee amount daalein.");
      return;
    }
    onAddWaiting({
      name: name.trim(),
      phone: cleanPhone.slice(-10),
      preferredShift,
      examTarget,
      requestedDate: todayISO(),
      budgetFee: Math.round(fee),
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Waiting List
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Seat free hote hi matching waiting student automatically highlight hota hai
          </p>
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
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
        >
          <IconPlus className="h-4 w-4" />
          Add to Waiting List
        </button>
      </div>

      {/* Live Free Seat Availability Banner */}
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
                  ? "border-emerald-200 bg-emerald-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-xs font-bold text-slate-900">{sh.name}</p>
              <p
                className={`mt-1 text-lg font-extrabold ${
                  count > 0 ? "text-emerald-700" : "text-slate-400"
                }`}
              >
                {count} free
              </p>
            </div>
          );
        })}
      </div>

      {/* List */}
      {waitingList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-bold text-slate-900">
            Waiting list khaali hai
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Naye inquiries yahan add karein taaki WhatsApp me kho na jayein.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Add First Student
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {waitingList.map((entry, idx) => {
            const freeSeats = freeByShift[entry.preferredShift];
            const firstFree = freeSeats[0];
            const isSuggested = suggestedIds.has(entry.id) && Boolean(firstFree);
            const firstLabel = firstFree
              ? settings.blocks.length > 1
                ? `${firstFree.blockName} · ${firstFree.displayLabel}`
                : firstFree.displayLabel
              : "";
            const waText = `Namaste ${entry.name} ji, ${settings.libraryName} se update: Aapke preferred ${getShiftLabel(settings, entry.preferredShift)} shift me Seat ${firstLabel} available hai. Kya hum aapke naam reserve kar dein?`;
            const waUrl = `https://wa.me/${cleanPhoneForWhatsApp(entry.phone)}?text=${encodeURIComponent(waText)}`;

            return (
              <div
                key={entry.id}
                className={`rounded-2xl border p-4 shadow-sm transition ${
                  isSuggested
                    ? "border-amber-400 bg-amber-50/70 ring-1 ring-amber-300"
                    : "border-slate-200 bg-white"
                }`}
              >
                {isSuggested && (
                  <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <IconSparkle className="h-3 w-3" />
                    Suggested Next • Seat {firstLabel} Free in{" "}
                    {getShiftLabel(settings, entry.preferredShift)}
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">
                        {entry.name}
                      </h3>
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                        {entry.examTarget}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      +91 {entry.phone} • Preferred:{" "}
                      <span className="font-semibold text-slate-800">
                        {getShiftLabel(settings, entry.preferredShift)}
                      </span>{" "}
                      • Budget {formatINR(entry.budgetFee)} • Added{" "}
                      {formatDateShort(entry.requestedDate)}
                    </p>
                    {entry.notes && (
                      <p className="mt-1 text-xs italic text-slate-500">
                        “{entry.notes}”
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
                        className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                      >
                        Assign Seat {firstFree.displayLabel}
                      </button>
                    )}
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <IconWhatsApp className="h-3.5 w-3.5" />
                      Message
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveWaiting(entry.id)}
                      aria-label="Remove from waiting list"
                      className="rounded-xl border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50"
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

      {/* Add Waiting Student Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add to Waiting List"
        subtitle="Preferred shift aur phone number save karein"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sonu Kumar"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                WhatsApp Phone *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit number"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Preferred Shift
              </label>
              <select
                value={preferredShift}
                onChange={(e) => {
                  const sh = e.target.value as Shift;
                  setPreferredShift(sh);
                  setBudgetFee(String(getShiftDefaultFee(settings, sh)));
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                {settings.shifts.map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {sh.name} ({getShiftTimeRange(settings, sh.id)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Exam Target
              </label>
              <select
                value={examTarget}
                onChange={(e) => setExamTarget(e.target.value as ExamTarget)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                {EXAM_TARGETS.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Budget Fee (₹)
              </label>
              <input
                type="number"
                min={100}
                step={50}
                value={budgetFee}
                onChange={(e) => setBudgetFee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. AC corner seat chahiye"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Add to Waiting List
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
