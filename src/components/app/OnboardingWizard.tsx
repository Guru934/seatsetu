"use client";

import React, { useState } from "react";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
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
  const { t } = useLanguage();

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
      setError(t.onboarding.errName);
      return;
    }
    if (!area.trim()) {
      setError(t.onboarding.errArea);
      return;
    }
    const startNum = Math.floor(Number(seatStart));
    const countNum = Math.floor(Number(seatCount));
    const perRowNum = Math.floor(Number(seatsPerRow));

    if (!Number.isFinite(startNum) || startNum < 1) {
      setError(t.onboarding.errStart);
      return;
    }
    if (!Number.isFinite(countNum) || countNum < 1 || countNum > 300) {
      setError(t.onboarding.errCount);
      return;
    }
    if (!Number.isFinite(perRowNum) || perRowNum < 1 || perRowNum > 20) {
      setError(t.onboarding.errPerRow);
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
      setError(err instanceof Error ? err.message : t.onboarding.errGeneric);
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 text-[#1C1917] sm:py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <div className="flex items-center gap-2">
            <LanguageToggle compact />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:border-rose-200 hover:bg-[#FDF0F2] hover:text-rose-700"
            >
              <IconLogOut className="h-3.5 w-3.5" />
              {t.common.logout}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-6 shadow-[0_6px_24px_rgba(28,25,23,0.04)] sm:p-8">
          <span className="inline-block rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-3 py-1 text-xs font-semibold text-teal-800">
            {t.onboarding.badge}
          </span>
          <h1 className="font-display mt-3 text-2xl font-semibold tracking-tight text-[#1C1917]">
            {t.onboarding.title}
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            {t.onboarding.subtitle(userEmail)}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-6">
            <section className="space-y-4">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                {t.onboarding.section1}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.libraryName}
                  </label>
                  <input
                    type="text"
                    required
                    value={libraryName}
                    onChange={(e) => setLibraryName(e.target.value)}
                    placeholder={t.onboarding.libraryNamePlaceholder}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.area}
                  </label>
                  <input
                    type="text"
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder={t.onboarding.areaPlaceholder}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.ownerPhone}
                  </label>
                  <input
                    type="tel"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder={t.onboarding.ownerPhonePlaceholder}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.upiId}
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder={t.onboarding.upiPlaceholder}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4 border-t border-[#E7E2D9] pt-5">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                {t.onboarding.section2}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.blockName}
                  </label>
                  <input
                    type="text"
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    placeholder={t.onboarding.blockNamePlaceholder}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.seatPrefix}
                  </label>
                  <input
                    type="text"
                    value={seatPrefix}
                    onChange={(e) => setSeatPrefix(e.target.value)}
                    placeholder={t.onboarding.seatPrefixPlaceholder}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.startNum}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={seatStart}
                    onChange={(e) => setSeatStart(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.totalSeats}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={seatCount}
                    onChange={(e) => setSeatCount(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.perRow}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={seatsPerRow}
                    onChange={(e) => setSeatsPerRow(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-3 border-t border-[#E7E2D9] pt-5">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                {t.onboarding.section3}
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {shifts.map((shift) => (
                  <div
                    key={shift.id}
                    className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3.5"
                  >
                    <p className="text-xs font-semibold text-[#1C1917]">
                      {shift.name}
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      {shift.startTime} – {shift.endTime}
                    </p>
                    <label className="mt-2.5 block text-[11px] font-semibold text-[#44403C]">
                      {t.onboarding.feeLabel}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={shift.defaultFee}
                      onChange={(e) => updateShiftFee(shift.id, e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-sm font-semibold outline-none focus:border-teal-700"
                    />
                  </div>
                ))}
              </div>
            </section>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-[#FDF0F2] p-3 text-xs font-medium text-[#881337]">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t.onboarding.submitting : t.onboarding.submit}
              {!submitting && <IconArrowRight className="h-4 w-4" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
