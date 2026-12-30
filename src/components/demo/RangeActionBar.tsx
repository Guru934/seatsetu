"use client";

import React, { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconBan, IconCheck, IconX } from "@/components/Icons";
import { formatRangeLabel } from "@/lib/layout";

interface RangeActionBarProps {
  seatPrefix: string;
  rangeAnchorSeat: number | null;
  selectedSeats: number[];
  onDisableSelected: () => void;
  onEnableSelected: () => void;
  onApplyLabel: (label: string) => void;
  onClearSelection: () => void;
  onExit: () => void;
}

export function RangeActionBar({
  seatPrefix,
  rangeAnchorSeat,
  selectedSeats,
  onDisableSelected,
  onEnableSelected,
  onApplyLabel,
  onClearSelection,
  onExit,
}: RangeActionBarProps) {
  const { t } = useLanguage();
  const [labelInput, setLabelInput] = useState("");

  const hasSelection = selectedSeats.length > 0;
  const rangeLabel = hasSelection
    ? formatRangeLabel(seatPrefix, selectedSeats)
    : "";

  return (
    <div className="space-y-3 rounded-2xl border-2 border-teal-700/30 bg-[#EEF6F4] p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#134E4A] sm:text-sm">
          {hasSelection
            ? t.layout.selectedSummary(rangeLabel, selectedSeats.length)
            : rangeAnchorSeat !== null
            ? t.layout.selectEndHint(`${seatPrefix}${rangeAnchorSeat}`)
            : t.layout.selectStartHint}
        </p>
        <div className="flex items-center gap-2">
          {hasSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              className="min-h-[34px] rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {t.layout.bulkCancel}
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            aria-label={t.layout.exitSelectMode}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CCE3DF] bg-white px-2.5 text-xs font-semibold text-[#115E59] hover:bg-[#FAF7F2]"
          >
            <IconX className="h-3.5 w-3.5" />
            {t.layout.exitSelectMode}
          </button>
        </div>
      </div>

      {hasSelection && (
        <div className="flex flex-col gap-2.5 border-t border-[#CCE3DF] pt-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDisableSelected}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:bg-[#FDF0F2]"
            >
              <IconBan className="h-3.5 w-3.5" />
              {t.layout.bulkDisable}
            </button>
            <button
              type="button"
              onClick={onEnableSelected}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 text-xs font-semibold text-[#065F46] transition hover:bg-[#EFFAF5]"
            >
              <IconCheck className="h-3.5 w-3.5" />
              {t.layout.bulkEnable}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onApplyLabel(labelInput);
            }}
            className="flex flex-1 flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder={t.layout.bulkSectionPlaceholder}
              className="min-h-[38px] min-w-[140px] flex-1 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700"
            />
            <button
              type="submit"
              className="min-h-[38px] rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {t.layout.bulkApplyLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                setLabelInput("");
                onApplyLabel("");
              }}
              className="min-h-[38px] rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {t.layout.bulkClearLabel}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#57534E]">
            <span>{t.layout.bulkPresetsLabel}</span>
            {[t.layout.presetGirls, t.layout.presetAC, t.layout.presetQuiet].map(
              (preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setLabelInput(preset);
                    onApplyLabel(preset);
                  }}
                  className="rounded-md border border-[#CCE3DF] bg-white px-2 py-0.5 font-semibold text-[#115E59] hover:bg-[#dcece9]"
                >
                  {preset}
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
