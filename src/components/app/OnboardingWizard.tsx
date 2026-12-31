"use client";

import React, { useMemo, useState } from "react";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert, IconArrowRight, IconLogOut, IconSparkle } from "@/components/Icons";
import { LayoutPreview } from "@/components/demo/LayoutPreview";
import { OnboardingInput } from "@/lib/db";
import {
  DEFAULT_ROW_NAME_PREFIX,
  LAYOUT_TEMPLATES,
  computeBlockMetricsFromRows,
  generateSequentialRows,
} from "@/lib/layout";
import { LayoutTemplate, RowLayoutType, ShiftConfig } from "@/lib/types";

interface OnboardingWizardProps {
  userEmail?: string;
  initialOwnerName?: string;
  initialLibraryName?: string;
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
  initialOwnerName,
  initialLibraryName,
  onLogout,
  onComplete,
}: OnboardingWizardProps) {
  const { t, lang } = useLanguage();

  const [libraryName, setLibraryName] = useState(initialLibraryName ?? "");
  const [ownerName, setOwnerName] = useState(initialOwnerName ?? "");
  const [area, setArea] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [upiId, setUpiId] = useState("");

  const [blockName, setBlockName] = useState("Hall A");
  const [seatPrefix, setSeatPrefix] = useState("");
  const [seatStart, setSeatStart] = useState("1");
  const [layoutType, setLayoutType] = useState<RowLayoutType>("double");
  const [rowCount, setRowCount] = useState("2");
  const [seatsPerSide, setSeatsPerSide] = useState("10");
  const [rowNamePrefix, setRowNamePrefix] = useState("Table");
  const [sectionLabel, setSectionLabel] = useState("");

  const [shifts, setShifts] = useState<ShiftConfig[]>(DEFAULT_SHIFTS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewRows = useMemo(
    () =>
      generateSequentialRows({
        rowCount: Math.max(1, Math.min(30, Math.floor(Number(rowCount) || 1))),
        seatsPerSide: Math.max(1, Math.min(30, Math.floor(Number(seatsPerSide) || 1))),
        layoutType,
        seatStart: Math.max(1, Math.floor(Number(seatStart) || 1)),
        rowNamePrefix,
        sectionLabel,
      }),
    [rowCount, seatsPerSide, layoutType, seatStart, rowNamePrefix, sectionLabel]
  );

  const layoutMetrics = useMemo(
    () => computeBlockMetricsFromRows(previewRows, Number(seatStart) || 1, 0),
    [previewRows, seatStart]
  );

  function getTemplateLabel(key: LayoutTemplate["nameKey"]): string {
    switch (key) {
      case "patna100":
        return t.layout.templatePatna100;
      case "cabin48":
        return t.layout.templateCabin48;
      case "small32":
        return t.layout.templateSmall32;
      case "wall30":
        return t.layout.templateWall30;
    }
  }

  function applyTemplate(tpl: LayoutTemplate) {
    setLayoutType(tpl.layoutType);
    setRowCount(String(tpl.rowCount));
    setSeatsPerSide(String(tpl.seatsPerSide));
    setRowNamePrefix(tpl.rowNamePrefix);
    setSeatPrefix(tpl.seatPrefix);
    setError(null);
  }

  function handleLayoutTypeChange(nextType: RowLayoutType) {
    setLayoutType(nextType);
    if (
      rowNamePrefix === DEFAULT_ROW_NAME_PREFIX.double ||
      rowNamePrefix === DEFAULT_ROW_NAME_PREFIX.single ||
      rowNamePrefix === DEFAULT_ROW_NAME_PREFIX.cabin
    ) {
      setRowNamePrefix(DEFAULT_ROW_NAME_PREFIX[nextType]);
    }
  }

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
    if (!Number.isFinite(startNum) || startNum < 1) {
      setError(t.onboarding.errStart);
      return;
    }
    if (layoutMetrics.seatCount < 1 || layoutMetrics.seatCount > 600) {
      setError(t.onboarding.errCount);
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({
        libraryName: libraryName.trim(),
        area: area.trim(),
        city: "Patna",
        ownerName: ownerName.trim() || undefined,
        ownerPhone: ownerPhone.replace(/\D/g, "").slice(-10),
        upiId: upiId.trim(),
        blockName: blockName.trim() || "Hall A",
        seatPrefix: seatPrefix.trim(),
        seatStart: layoutMetrics.seatStart,
        seatCount: layoutMetrics.seatCount,
        seatsPerRow: layoutMetrics.seatsPerRow,
        layout: previewRows,
        seatSections: {},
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
          <p className="mt-2 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 py-2 text-xs font-medium text-[#115E59]">
            {lang === "hinglish"
              ? "Aapka 14 din ka FREE trial aaj se shuru hoga — koi card ya advance payment nahi."
              : "Your 14-day FREE trial starts today — no card or advance payment required."}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-6">
            <section className="space-y-4">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                {t.onboarding.section1}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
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
                    {lang === "hinglish" ? "Aapka naam (Owner)" : "Owner name"}
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder={
                      lang === "hinglish" ? "Jaise: Rajesh Sharma" : "e.g. Rajesh Sharma"
                    }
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[#1C1917]">
                  <IconSparkle className="h-4 w-4 text-teal-700" />
                  {t.onboarding.section2}
                </h2>
                <span className="rounded-full bg-[#EEF6F4] px-2.5 py-0.5 text-xs font-bold text-teal-800">
                  {t.layout.previewTotal(
                    previewRows.length,
                    layoutMetrics.seatCount,
                    layoutType === "cabin"
                      ? previewRows.length === 1
                        ? "cabin"
                        : "cabins"
                      : layoutType === "single"
                      ? previewRows.length === 1
                        ? "row"
                        : "rows"
                      : previewRows.length === 1
                      ? "table"
                      : "tables"
                  )}
                </span>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                  {t.layout.templateTitle}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {LAYOUT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="min-h-[34px] rounded-lg border border-[#D6CFC2] bg-[#FAF7F2] px-2.5 text-xs font-medium text-[#1C1917] transition hover:border-teal-700 hover:bg-[#EEF6F4]"
                    >
                      {getTemplateLabel(tpl.nameKey)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.onboarding.blockName}
                  </label>
                  <input
                    type="text"
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    placeholder={t.onboarding.blockNamePlaceholder}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.layout.layoutType}
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-[#D6CFC2] bg-white p-1">
                    {(["double", "single", "cabin"] as RowLayoutType[]).map((lt) => {
                      const active = layoutType === lt;
                      const shortLabel =
                        lt === "double"
                          ? t.layout.typeDoubleShort
                          : lt === "single"
                          ? t.layout.typeSingleShort
                          : t.layout.typeCabinShort;
                      return (
                        <button
                          key={lt}
                          type="button"
                          onClick={() => handleLayoutTypeChange(lt)}
                          className={`min-h-[32px] rounded-lg px-2 text-xs font-semibold transition ${
                            active
                              ? "bg-teal-700 text-white"
                              : "text-[#57534E] hover:bg-[#FAF7F2]"
                          }`}
                        >
                          {shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.layout.rowCount}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={rowCount}
                    onChange={(e) => setRowCount(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {layoutType === "double"
                      ? t.layout.seatsPerSide
                      : t.layout.seatsPerRowLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={seatsPerSide}
                    onChange={(e) => setSeatsPerSide(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.layout.startNumber}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={seatStart}
                    onChange={(e) => setSeatStart(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.layout.rowNamePrefix}
                  </label>
                  <input
                    type="text"
                    value={rowNamePrefix}
                    onChange={(e) => setRowNamePrefix(e.target.value)}
                    placeholder={t.layout.rowNamePrefixPlaceholder}
                    className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700"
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
                    className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C]">
                    {t.layout.sectionOptional}
                  </label>
                  <input
                    type="text"
                    value={sectionLabel}
                    onChange={(e) => setSectionLabel(e.target.value)}
                    placeholder={t.layout.sectionPlaceholder}
                    className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
                <p className="text-[11px] font-semibold text-[#1C1917]">
                  {t.layout.previewTitle}
                </p>
                <LayoutPreview rows={previewRows} seatPrefix={seatPrefix.trim()} maxPreviewRows={4} />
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
