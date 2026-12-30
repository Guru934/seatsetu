"use client";

import React, { useMemo, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconSparkle } from "@/components/Icons";
import {
  DEFAULT_ROW_NAME_PREFIX,
  LAYOUT_TEMPLATES,
  computeBlockMetricsFromRows,
  generateSequentialRows,
} from "@/lib/layout";
import { generateId } from "@/lib/store";
import { Block, LayoutTemplate, RowLayoutType, SeatRow } from "@/lib/types";
import { LayoutPreview } from "./LayoutPreview";

interface BulkLayoutWizardProps {
  defaultHallName?: string;
  defaultSeatStart?: number;
  submitLabel?: string;
  showHallName?: boolean;
  onGenerate: (block: Block) => void;
  onCancel?: () => void;
}

export function BulkLayoutWizard({
  defaultHallName = "Hall A",
  defaultSeatStart = 1,
  submitLabel,
  showHallName = true,
  onGenerate,
  onCancel,
}: BulkLayoutWizardProps) {
  const { t } = useLanguage();

  const [hallName, setHallName] = useState(defaultHallName);
  const [layoutType, setLayoutType] = useState<RowLayoutType>("double");
  const [rowCount, setRowCount] = useState("2");
  const [seatsPerSide, setSeatsPerSide] = useState("10");
  const [seatStart, setSeatStart] = useState(String(defaultSeatStart));
  const [rowNamePrefix, setRowNamePrefix] = useState("Table");
  const [seatPrefix, setSeatPrefix] = useState("");
  const [sectionLabel, setSectionLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const parsedRowCount = Math.max(1, Math.min(30, Math.floor(Number(rowCount) || 1)));
  const parsedPerSide = Math.max(1, Math.min(30, Math.floor(Number(seatsPerSide) || 1)));
  const parsedStart = Math.max(1, Math.floor(Number(seatStart) || 1));

  const previewRows = useMemo<SeatRow[]>(
    () =>
      generateSequentialRows({
        rowCount: parsedRowCount,
        seatsPerSide: parsedPerSide,
        layoutType,
        seatStart: parsedStart,
        rowNamePrefix,
        sectionLabel,
      }),
    [parsedRowCount, parsedPerSide, layoutType, parsedStart, rowNamePrefix, sectionLabel]
  );

  const metrics = useMemo(
    () => computeBlockMetricsFromRows(previewRows, parsedStart, 0),
    [previewRows, parsedStart]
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedHall = hallName.trim();
    if (showHallName && !trimmedHall) {
      setError(t.settings.errBlockName);
      return;
    }
    if (metrics.seatCount < 1 || metrics.seatCount > 600) {
      setError(t.settings.errSeatCount);
      return;
    }

    const block: Block = {
      id: generateId("block"),
      name: trimmedHall || "Hall A",
      seatPrefix: seatPrefix.trim(),
      seatStart: metrics.seatStart,
      seatCount: metrics.seatCount,
      seatsPerRow: metrics.seatsPerRow,
      disabledSeats: [],
      layout: previewRows,
      seatSections: {},
    };
    onGenerate(block);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4]/50 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#134E4A] sm:text-base">
            <IconSparkle className="h-4 w-4 text-teal-700" />
            {t.layout.wizardTitle}
          </h3>
          <p className="mt-0.5 text-xs text-[#115E59]">{t.layout.wizardSub}</p>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-teal-800 ring-1 ring-[#CCE3DF]">
          {t.layout.previewTotal(previewRows.length, metrics.seatCount)}
        </span>
      </div>

      {/* Ready templates */}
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
              className="min-h-[34px] rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-xs font-medium text-[#1C1917] transition hover:border-teal-700 hover:bg-[#EEF6F4]"
            >
              {getTemplateLabel(tpl.nameKey)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-[#FDF0F2] px-3 py-2 text-xs font-semibold text-[#881337]">
          {error}
        </p>
      )}

      {/* Inputs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {showHallName && (
          <div className="col-span-2 sm:col-span-1">
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.layout.hallName}
            </label>
            <input
              type="text"
              value={hallName}
              onChange={(e) => setHallName(e.target.value)}
              placeholder={t.layout.hallNamePlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
        )}

        <div className={showHallName ? "col-span-2 sm:col-span-2" : "col-span-2 sm:col-span-3"}>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.layout.layoutType}
          </label>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#D6CFC2] bg-white p-1">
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
                  className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold transition ${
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

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.layout.rowCount}
          </label>
          <input
            type="number"
            min={1}
            max={30}
            value={rowCount}
            onChange={(e) => setRowCount(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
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
            className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.layout.startNumber}
          </label>
          <input
            type="number"
            min={1}
            value={seatStart}
            onChange={(e) => setSeatStart(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.layout.rowNamePrefix}
          </label>
          <input
            type="text"
            value={rowNamePrefix}
            onChange={(e) => setRowNamePrefix(e.target.value)}
            placeholder={t.layout.rowNamePrefixPlaceholder}
            className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.layout.seatPrefixOptional}
          </label>
          <input
            type="text"
            value={seatPrefix}
            onChange={(e) => setSeatPrefix(e.target.value)}
            placeholder={t.layout.seatPrefixPlaceholder}
            className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.layout.sectionOptional}
          </label>
          <input
            type="text"
            value={sectionLabel}
            onChange={(e) => setSectionLabel(e.target.value)}
            placeholder={t.layout.sectionPlaceholder}
            className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
          />
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-2 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#1C1917]">
            {t.layout.previewTitle}
          </p>
          <p className="text-[11px] text-[#57534E]">
            {t.layout.previewScrollHint}
          </p>
        </div>
        <LayoutPreview rows={previewRows} seatPrefix={seatPrefix.trim()} />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
          >
            {t.common.cancel}
          </button>
        )}
        <button
          type="submit"
          className="min-h-[42px] rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white transition hover:bg-teal-800 sm:text-sm"
        >
          {submitLabel ?? t.layout.generateBtn(metrics.seatCount)}
        </button>
      </div>
    </form>
  );
}
