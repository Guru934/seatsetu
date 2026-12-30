"use client";

import React, { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert, IconPlus, IconTrash } from "@/components/Icons";
import {
  createBulkExtraSeats,
  getExtraSeats,
  getNextBlockSeatNumber,
  getRowSeatNumbers,
  hasStructuredLayout,
} from "@/lib/layout";
import { getSeatDisplayLabel, getStudentsOnSeat } from "@/lib/seat-utils";
import { Block, Student } from "@/lib/types";

interface ExtraSeatsEditorProps {
  block: Block;
  students: Student[];
  onSaveBlock: (updated: Block) => void;
}

export function ExtraSeatsEditor({
  block,
  students,
  onSaveBlock,
}: ExtraSeatsEditorProps) {
  const { t } = useLanguage();
  const extraSeats = getExtraSeats(block);
  const nextNumber = getNextBlockSeatNumber(block);

  const [count, setCount] = useState("2");
  const [startNum, setStartNum] = useState(String(nextNumber));
  const [label, setLabel] = useState("Corner");
  const [sectionLabel, setSectionLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  function getRegularSeatNumbers(): Set<number> {
    const set = new Set<number>();
    if (hasStructuredLayout(block)) {
      for (const r of block.layout!) {
        for (const n of getRowSeatNumbers(r)) set.add(n);
      }
    } else {
      for (let i = 0; i < Math.max(0, block.seatCount); i++) {
        set.add(block.seatStart + i);
      }
    }
    return set;
  }

  function handleBulkAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedCount = Math.max(1, Math.min(100, Math.floor(Number(count) || 1)));
    const parsedStart = Math.max(1, Math.floor(Number(startNum) || nextNumber));
    const regularNums = getRegularSeatNumbers();

    const { nextExtraSeats, addedCount } = createBulkExtraSeats(
      extraSeats,
      regularNums,
      parsedCount,
      parsedStart,
      label,
      sectionLabel
    );

    const updated: Block = {
      ...block,
      extraSeats: nextExtraSeats,
      seatCount: regularNums.size + nextExtraSeats.length,
    };
    onSaveBlock(updated);
    setStartNum(String(getNextBlockSeatNumber(updated)));
    if (addedCount === 0) {
      setError(t.settings.errStartNum);
    }
  }

  function handleRemove(seatNumber: number) {
    setError(null);
    const occupants = getStudentsOnSeat(students, block.id, seatNumber);
    if (occupants.length > 0) {
      setError(t.extraSeats.errOccupied(getSeatDisplayLabel(block, seatNumber)));
      return;
    }
    const regularNums = getRegularSeatNumbers();
    const nextExtraSeats = extraSeats.filter((e) => e.seatNumber !== seatNumber);
    onSaveBlock({
      ...block,
      extraSeats: nextExtraSeats,
      seatCount: regularNums.size + nextExtraSeats.length,
      disabledSeats: block.disabledSeats.filter((n) => n !== seatNumber),
    });
  }

  const parsedCountPreview = Math.max(1, Math.min(100, Math.floor(Number(count) || 1)));

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
      <div>
        <p className="text-xs font-semibold text-[#1C1917]">
          {t.extraSeats.title}
        </p>
        <p className="text-[11px] text-[#57534E]">{t.extraSeats.subtitle}</p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-[#FDF0F2] px-2.5 py-2 text-xs font-medium text-[#881337]">
          <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleBulkAdd} className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
              {t.extraSeats.countLabel}
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="min-h-[38px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-xs outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
              {t.extraSeats.startLabel}
            </label>
            <div className="flex gap-1">
              <input
                type="number"
                min={1}
                value={startNum}
                onChange={(e) => setStartNum(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2 text-xs outline-none focus:border-teal-700"
              />
              <button
                type="button"
                onClick={() => setStartNum(String(nextNumber))}
                className="min-h-[38px] shrink-0 rounded-lg border border-[#D6CFC2] bg-white px-2 text-[10px] font-semibold text-teal-800 hover:bg-[#EEF6F4]"
              >
                {t.extraSeats.useNextBtn}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
              {t.extraSeats.labelLabel}
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t.extraSeats.labelPlaceholder}
              className="min-h-[38px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-xs outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
              {t.extraSeats.sectionLabel}
            </label>
            <input
              type="text"
              value={sectionLabel}
              onChange={(e) => setSectionLabel(e.target.value)}
              placeholder={t.extraSeats.sectionPlaceholder}
              className="min-h-[38px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-xs outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              t.extraSeats.presetCorner,
              t.extraSeats.presetWall,
              t.extraSeats.presetWindow,
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLabel(preset)}
                className={`min-h-[28px] rounded-full border px-2.5 text-[11px] font-semibold transition ${
                  label === preset
                    ? "border-teal-700 bg-[#EEF6F4] text-teal-800"
                    : "border-[#D6CFC2] bg-white text-[#57534E] hover:bg-[#F4EFE6]"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            <IconPlus className="h-3.5 w-3.5" />
            {t.extraSeats.addBulkBtn(parsedCountPreview)}
          </button>
        </div>
      </form>

      {extraSeats.length > 0 && (
        <div className="border-t border-[#E7E2D9] pt-2.5">
          <p className="mb-2 text-[11px] font-semibold text-[#44403C]">
            {t.extraSeats.existingTitle(extraSeats.length)}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {extraSeats.map((ex) => (
              <span
                key={ex.seatNumber}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CFC2] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1917]"
              >
                <span>{getSeatDisplayLabel(block, ex.seatNumber)}</span>
                {ex.label && (
                  <span className="rounded bg-[#F4EFE6] px-1.5 py-[1px] text-[10px] font-medium text-[#57534E]">
                    {ex.label}
                  </span>
                )}
                {ex.sectionLabel && (
                  <span className="rounded bg-[#EEF6F4] px-1.5 py-[1px] text-[10px] font-medium text-teal-800">
                    {ex.sectionLabel}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(ex.seatNumber)}
                  aria-label={t.extraSeats.removeAria}
                  className="ml-0.5 text-[#78716C] transition hover:text-rose-700"
                >
                  <IconTrash className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
