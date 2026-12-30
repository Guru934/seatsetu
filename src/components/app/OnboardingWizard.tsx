"use client";

import React, { useState } from "react";
import { Logo } from "@/components/Logo";
import { IconAlert, IconArrowRight, IconLogOut } from "@/components/Icons";
import { OnboardingInput } from "@/lib/db";
import { ShiftConfig } from "@/lib/types";

interface OnboardingWizardProps {
  userEmail?: string;
  onLogout: () => void;
  onComplete: (input: OnboardingInput) => Promise<void>;
}

const DEFAULT_SHIFTS: ShiftConfig[] = [
  {
    id: "morning",
    name: "Morning",
    startTime: "06:00",
    endTime: "12:00",
    defaultFee: 600,
  },
  {
    id: "evening",
    name: "Evening",
    startTime: "12:00",
    endTime: "18:00",
    defaultFee: 600,
  },
  {
    id: "full_day",
    name: "Full Day",
    startTime: "06:00",
    endTime: "22:00",
    defaultFee: 1000,
  },
];

export function OnboardingWizard({
  userEmail,
  onLogout,
  onComplete,
}: OnboardingWizardProps) {
  const [libraryName, setLibraryName] = useState("");
  const [area, setArea] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [upiId, setUpiId] = useState("");

  const [blockName, setBlockName] = useState("Hall A");
  const [seatPrefix, setSeatPrefix] = useState("");
  const [seatStart, setSeatStart] = useState("1");
  const [seatCount, setSeatCount] = useState("40");
  const [seatsPerRow, setSeatsPerRow] = useState("8");

  const [shifts, setShifts] = useState<ShiftConfig[]>(DEFAULT_SHIFTS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateShiftFee(id: ShiftConfig["id"], feeStr: string) {
    const val = Math.max(0, Math.floor(Number(feeStr) || 0));
    setShifts((prev) =>
      prev.map((s) => (s.id === id ? { ...s, defaultFee: val } : s))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!libraryName.trim()) {
      setError("Library ka naam daalein.");
      return;
    }
    if (!area.trim()) {
      setError("Area / locality ka naam daalein (e.g. Boring Road).");
      return;
    }
    const startNum = Math.floor(Number(seatStart));
    const countNum = Math.floor(Number(seatCount));
    const perRowNum = Math.floor(Number(seatsPerRow));

    if (!Number.isFinite(startNum) || startNum < 1) {
      setError("Seat start number 1 ya usse bada hona chahiye.");
      return;
    }
    if (!Number.isFinite(countNum) || countNum < 1 || countNum > 300) {
      setError("Total seats 1 se 300 ke beech hona chahiye.");
      return;
    }
    if (!Number.isFinite(perRowNum) || perRowNum < 1 || perRowNum > 20) {
      setError("Seats per row 1 se 20 ke beech hona chahiye.");
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({
        libraryName: libraryName.trim(),
        area: area.trim(),
        city: "Patna",
        ownerPhone: ownerPhone.replace(/\D/g, "").slice(-10),
        upiId: upiId.trim(),
        blockName: blockName.trim() || "Hall A",
        seatPrefix: seatPrefix.trim(),
        seatStart: startNum,
        seatCount: countNum,
        seatsPerRow: perRowNum,
        shifts,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Library setup nahi ho payi. Dobara koshish karein."
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
          >
            <IconLogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
            Quick Setup • 1 Minute
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">
            Apni Library Setup Karein
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {userEmail ? `Logged in as ${userEmail}. ` : ""}
            Ye details baad me Settings tab se kabhi bhi badal sakte hain.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {/* Section 1: Library Profile */}
            <section className="space-y-4">
              <h2 className="text-sm font-bold text-slate-800">
                1. Library Details
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Library Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={libraryName}
                    onChange={(e) => setLibraryName(e.target.value)}
                    placeholder="e.g. Nalanda Self-Study Library"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Area / Locality *
                  </label>
                  <input
                    type="text"
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. Musallahpur Hat"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Owner Phone
                  </label>
                  <input
                    type="tel"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="9835099887"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    UPI ID (WhatsApp fee reminder ke liye, optional)
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. mylibrary@upi"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: First Block */}
            <section className="space-y-4 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-bold text-slate-800">
                2. Pehla Hall / Block Seats
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Block Name
                  </label>
                  <input
                    type="text"
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    placeholder="Hall A"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Seat Prefix (optional)
                  </label>
                  <input
                    type="text"
                    value={seatPrefix}
                    onChange={(e) => setSeatPrefix(e.target.value)}
                    placeholder="e.g. A- ya blank chhodein"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Start #
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={seatStart}
                    onChange={(e) => setSeatStart(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Total Seats
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={seatCount}
                    onChange={(e) => setSeatCount(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Per Row
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={seatsPerRow}
                    onChange={(e) => setSeatsPerRow(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Shifts & Default Fees */}
            <section className="space-y-3 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-bold text-slate-800">
                3. Default Shifts & Monthly Fees (₹)
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {shifts.map((shift) => (
                  <div
                    key={shift.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="text-xs font-bold text-slate-800">
                      {shift.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {shift.startTime} – {shift.endTime}
                    </p>
                    <label className="mt-2 block text-[11px] font-semibold text-slate-600">
                      Fee (₹/month)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={shift.defaultFee}
                      onChange={(e) => updateShiftFee(shift.id, e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold outline-none focus:border-teal-600"
                    />
                  </div>
                ))}
              </div>
            </section>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Library ban rahi hai..." : "Library Start Karein"}
              {!submitting && <IconArrowRight className="h-4 w-4" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
