"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert, IconBan, IconCheck, IconTrash } from "@/components/Icons";
import {
  generateSequentialRows,
  getExtraSeats,
  hasStructuredLayout,
} from "@/lib/layout";
import {
  getBlockSeatNumbers,
  getSeatDisplayLabel,
  getStudentsAffectedByBlockResize,
  getStudentsInBlock,
  getStudentsOnSeat,
  isSeatDisabled,
} from "@/lib/seat-utils";
import { Block, SHIFT_LABELS, Student } from "@/lib/types";
import { ExtraSeatsEditor } from "./ExtraSeatsEditor";
import { RowLayoutEditor } from "./RowLayoutEditor";

interface BlockEditorCardProps {
  block: Block;
  students: Student[];
  canDelete: boolean;
  onSaveBlock: (updated: Block) => void;
  onDeleteBlock: (blockId: string) => void;
  onToggleSeatDisabled: (blockId: string, seatNumber: number) => void;
}

export function BlockEditorCard({
  block,
  students,
  canDelete,
  onSaveBlock,
  onDeleteBlock,
  onToggleSeatDisabled,
}: BlockEditorCardProps) {
  const { t } = useLanguage();
  const [name, setName] = useState(block.name);
  const [seatPrefix, setSeatPrefix] = useState(block.seatPrefix);
  const [seatStart, setSeatStart] = useState(String(block.seatStart));
  const [seatCount, setSeatCount] = useState(String(block.seatCount));
  const [seatsPerRow, setSeatsPerRow] = useState(String(block.seatsPerRow));
  const [showSeatToggles, setShowSeatToggles] = useState(false);
  const [showRowEditor, setShowRowEditor] = useState(false);
  const [showExtraEditor, setShowExtraEditor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [affectedStudents, setAffectedStudents] = useState<Student[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(block.name);
    setSeatPrefix(block.seatPrefix);
    setSeatStart(String(block.seatStart));
    setSeatCount(String(block.seatCount));
    setSeatsPerRow(String(block.seatsPerRow));
  }, [block]);

  const studentsInBlock = getStudentsInBlock(students, block.id);
  const seatNumbers = getBlockSeatNumbers(block);
  const validDisabledCount = block.disabledSeats.filter((n) =>
    seatNumbers.includes(n)
  ).length;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAffectedStudents([]);

    const trimmedName = name.trim();
    const startNum = Math.floor(Number(seatStart));
    const countNum = Math.floor(Number(seatCount));
    const perRowNum = Math.floor(Number(seatsPerRow));

    if (!trimmedName) {
      setError(t.settings.errBlockName);
      return;
    }
    if (!Number.isFinite(startNum) || startNum < 1) {
      setError(t.settings.errStartNum);
      return;
    }
    if (!Number.isFinite(countNum) || countNum < 1 || countNum > 300) {
      setError(t.settings.errSeatCount);
      return;
    }
    if (!Number.isFinite(perRowNum) || perRowNum < 1 || perRowNum > 20) {
      setError(t.settings.errPerRow);
      return;
    }

    const affected = getStudentsAffectedByBlockResize(
      students,
      block.id,
      startNum,
      countNum
    );
    if (affected.length > 0) {
      setAffectedStudents(affected);
      setError(t.settings.errBlockResize(affected.length));
      return;
    }

    const validNums = new Set(
      Array.from({ length: countNum }, (_, i) => startNum + i)
    );
    const cleanedDisabled = block.disabledSeats.filter((n) => validNums.has(n));

    onSaveBlock({
      ...block,
      name: trimmedName,
      seatPrefix: seatPrefix.trim(),
      seatStart: startNum,
      seatCount: countNum,
      seatsPerRow: perRowNum,
      disabledSeats: cleanedDisabled,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  }

  function handleDelete() {
    setError(null);
    setAffectedStudents([]);
    if (!canDelete) {
      setError(t.settings.errMinBlock);
      return;
    }
    if (studentsInBlock.length > 0) {
      setAffectedStudents(studentsInBlock);
      setError(t.settings.errBlockHasStudents(studentsInBlock.length));
      return;
    }
    const ok = window.confirm(
      t.settings.blockDeleteConfirm(block.name, block.seatCount)
    );
    if (ok) onDeleteBlock(block.id);
  }

  function handleSeatToggle(num: number) {
    setError(null);
    setAffectedStudents([]);
    const currentlyDisabled = isSeatDisabled(block, num);
    if (!currentlyDisabled) {
      const occupants = getStudentsOnSeat(students, block.id, num);
      if (occupants.length > 0) {
        setAffectedStudents(occupants);
        setError(t.settings.errSeatOccupied(getSeatDisplayLabel(block, num)));
        return;
      }
    }
    onToggleSeatDisabled(block.id, num);
  }

  const endNum = block.seatStart + block.seatCount - 1;

  return (
    <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E7E2D9] pb-3">
        <div>
          <h3 className="text-base font-semibold text-[#1C1917]">
            {block.name}
          </h3>
          <p className="mt-0.5 text-xs text-[#57534E]">
            {getSeatDisplayLabel(block, block.seatStart)} –{" "}
            {getSeatDisplayLabel(block, endNum)} · {block.seatCount}{" "}
            {t.common.seats} · {block.seatsPerRow}/row · {studentsInBlock.length}{" "}
            {t.common.students}
            {validDisabledCount > 0
              ? ` · ${validDisabledCount} ${t.common.blocked}`
              : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDelete}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:bg-[#FDF0F2]"
        >
          <IconTrash className="h-3.5 w-3.5" />
          {t.common.delete}
        </button>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-[#FDF0F2] p-3 text-xs text-[#881337]">
          <div className="flex items-start gap-2 font-semibold">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <span>{error}</span>
          </div>
          {affectedStudents.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-6 text-[#9F1239]">
              {affectedStudents.map((st) => (
                <li key={st.id}>
                  <span className="font-semibold">{st.name}</span> —{" "}
                  {t.common.seat} {getSeatDisplayLabel(block, st.seatNumber)} (
                  {SHIFT_LABELS[st.shift] ?? st.shift})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-4 space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.settings.blockName}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.settings.blockNamePlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.settings.prefix}
            </label>
            <input
              type="text"
              value={seatPrefix}
              onChange={(e) => setSeatPrefix(e.target.value)}
              placeholder="A-"
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.settings.startNum}
            </label>
            <input
              type="number"
              min={1}
              value={seatStart}
              onChange={(e) => setSeatStart(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.settings.seatCount}
            </label>
            <input
              type="number"
              min={1}
              max={300}
              value={seatCount}
              onChange={(e) => setSeatCount(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-36">
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.settings.perRow}
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={seatsPerRow}
              onChange={(e) => setSeatsPerRow(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!hasStructuredLayout(block)) {
                  const perRow = Math.max(1, Math.min(20, block.seatsPerRow));
                  const rowCount = Math.max(1, Math.ceil(block.seatCount / perRow));
                  const generated = generateSequentialRows({
                    rowCount,
                    seatsPerSide: perRow,
                    layoutType: "single",
                    seatStart: block.seatStart,
                    rowNamePrefix: "Row",
                  });
                  onSaveBlock({ ...block, layout: generated });
                }
                setShowRowEditor((v) => !v);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
            >
              {hasStructuredLayout(block)
                ? showRowEditor
                  ? t.common.cancel
                  : t.layout.rowEditorTitle
                : t.layout.useStructuredLayout}
            </button>
            <button
              type="button"
              onClick={() => setShowExtraEditor((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
            >
              {t.extraSeats.groupHeading} ({getExtraSeats(block).length})
            </button>
            <button
              type="button"
              onClick={() => setShowSeatToggles((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#F4EFE6]"
            >
              <IconBan className="h-3.5 w-3.5" />
              {showSeatToggles
                ? t.settings.hideBlockedSeats
                : t.settings.manageBlockedSeats(validDisabledCount)}
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {savedNotice ? (
                <>
                  <IconCheck className="h-3.5 w-3.5" />
                  {t.common.saved}
                </>
              ) : (
                t.settings.saveBlock
              )}
            </button>
          </div>
        </div>
      </form>

      {showRowEditor && hasStructuredLayout(block) && (
        <RowLayoutEditor
          block={block}
          students={students}
          onSaveBlock={onSaveBlock}
        />
      )}

      {showExtraEditor && (
        <ExtraSeatsEditor
          block={block}
          students={students}
          onSaveBlock={onSaveBlock}
        />
      )}

      {showSeatToggles && (
        <div className="mt-4 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
          <p className="mb-2 text-xs text-[#57534E]">
            {t.settings.blockedSeatsHint}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {seatNumbers.map((num) => {
              const disabled = isSeatDisabled(block, num);
              const occupied =
                getStudentsOnSeat(students, block.id, num).length > 0;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleSeatToggle(num)}
                  className={`min-h-[38px] min-w-[44px] rounded-lg border px-2 text-xs font-semibold transition ${
                    disabled
                      ? "border-[#A8A29E] bg-[#E7E2D9] text-[#57534E] line-through"
                      : occupied
                      ? "border-[#CCE3DF] bg-[#EEF6F4] text-[#115E59]"
                      : "border-[#D6CFC2] bg-white text-[#1C1917] hover:border-rose-300 hover:bg-[#FDF0F2]"
                  }`}
                >
                  {getSeatDisplayLabel(block, num)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
