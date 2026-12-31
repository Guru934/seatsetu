"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert, IconCheck, IconPlus, IconTrash } from "@/components/Icons";
import {
  DEFAULT_ROW_NAME_PREFIX,
  computeBlockMetricsFromRows,
  findDuplicateRowSeats,
  getRowSeatCount,
  getRowSeatEnd,
  getStudentsAffectedByLayoutChange,
  recomputeRowStarts,
} from "@/lib/layout";
import { getSeatDisplayLabel } from "@/lib/seat-utils";
import { generateId } from "@/lib/store";
import { Block, RowLayoutType, SHIFT_LABELS, SeatRow, Student } from "@/lib/types";

interface RowLayoutEditorProps {
  block: Block;
  students: Student[];
  onSaveBlock: (updated: Block) => void;
}

export function RowLayoutEditor({
  block,
  students,
  onSaveBlock,
}: RowLayoutEditorProps) {
  const { t } = useLanguage();
  const [rows, setRows] = useState<SeatRow[]>(block.layout ?? []);
  const [error, setError] = useState<string | null>(null);
  const [affected, setAffected] = useState<Student[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setRows(block.layout ?? []);
  }, [block.layout]);

  function updateRow(rowId: string, patch: Partial<SeatRow>) {
    setError(null);
    setAffected([]);
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));
  }

  function handleAddRow(forceType?: RowLayoutType) {
    setError(null);
    setAffected([]);
    const lastRow = rows[rows.length - 1];
    const nextStart = lastRow ? getRowSeatEnd(lastRow) + 1 : block.seatStart;
    const layoutType: RowLayoutType = forceType ?? lastRow?.layoutType ?? "double";
    const newRow: SeatRow = {
      id: generateId("row"),
      name: `${DEFAULT_ROW_NAME_PREFIX[layoutType]} ${rows.length + 1}`,
      layoutType,
      seatsPerSide: forceType === "single" ? 6 : lastRow?.seatsPerSide ?? 8,
      seatStart: nextStart,
    };
    setRows((prev) => [...prev, newRow]);
  }

  function handleRemoveRow(rowId: string) {
    setError(null);
    setAffected([]);
    if (rows.length <= 1) {
      setError(t.layout.errMinRow);
      return;
    }
    const nextRows = rows.filter((r) => r.id !== rowId);
    const studentsLost = getStudentsAffectedByLayoutChange(
      students,
      block.id,
      nextRows
    );
    if (studentsLost.length > 0) {
      setAffected(studentsLost);
      setError(t.layout.errLayoutAffected(studentsLost.length));
      return;
    }
    setRows(nextRows);
  }

  function handleRenumber() {
    setError(null);
    setAffected([]);
    const startFrom = rows[0]?.seatStart ?? block.seatStart;
    setRows((prev) => recomputeRowStarts(prev, startFrom));
  }

  function handleSave() {
    setError(null);
    setAffected([]);
    if (rows.length === 0) {
      setError(t.layout.errMinRow);
      return;
    }
    const dupes = findDuplicateRowSeats(rows);
    if (dupes.length > 0) {
      setError(t.layout.errLayoutDupes(dupes.slice(0, 8).join(", ")));
      return;
    }
    const studentsLost = getStudentsAffectedByLayoutChange(
      students,
      block.id,
      rows
    );
    if (studentsLost.length > 0) {
      setAffected(studentsLost);
      setError(t.layout.errLayoutAffected(studentsLost.length));
      return;
    }
    const metrics = computeBlockMetricsFromRows(
      rows,
      block.seatStart,
      block.seatCount,
      block.extraSeats ?? []
    );
    const validSeatSet = new Set<number>();
    for (const r of rows) {
      const count = getRowSeatCount(r);
      for (let i = 0; i < count; i++) validSeatSet.add(r.seatStart + i);
    }
    const cleanedDisabled = block.disabledSeats.filter((n) => validSeatSet.has(n));

    onSaveBlock({
      ...block,
      seatStart: metrics.seatStart,
      seatCount: metrics.seatCount,
      seatsPerRow: metrics.seatsPerRow,
      disabledSeats: cleanedDisabled,
      layout: rows.map((r) => ({
        ...r,
        name: r.name.trim() || "Row",
        seatsPerSide: Math.max(1, Math.min(50, Math.floor(r.seatsPerSide))),
        seatStart: Math.max(1, Math.floor(r.seatStart)),
        ...(r.sectionLabel?.trim()
          ? { sectionLabel: r.sectionLabel.trim() }
          : { sectionLabel: undefined }),
      })),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  }

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#1C1917]">
            {t.layout.rowEditorTitle}
          </p>
          <p className="text-[11px] text-[#57534E]">{t.layout.rowEditorSub}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={handleRenumber}
            className="min-h-[34px] rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-[11px] font-semibold text-[#44403C] transition hover:bg-[#F4EFE6]"
          >
            {t.layout.renumberBtn}
          </button>
          <button
            type="button"
            onClick={() => handleAddRow("single")}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-[11px] font-semibold text-[#1C1917] transition hover:bg-[#F4EFE6]"
          >
            {t.extraSeats.addWallRowBtn}
          </button>
          <button
            type="button"
            onClick={() => handleAddRow()}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 text-[11px] font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
          >
            <IconPlus className="h-3.5 w-3.5" />
            {t.layout.addRowBtn}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-[#FDF0F2] p-2.5 text-xs text-[#881337]">
          <div className="flex items-start gap-2 font-semibold">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <span>{error}</span>
          </div>
          {affected.length > 0 && (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-6 text-[#9F1239]">
              {affected.map((st) => (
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

      <div className="space-y-2">
        {rows.map((row) => {
          const endNum = getRowSeatEnd(row);
          const totalInRow = getRowSeatCount(row);
          return (
            <div
              key={row.id}
              className="grid grid-cols-2 items-end gap-2 rounded-xl border border-[#E7E2D9] bg-white p-2.5 sm:grid-cols-12"
            >
              <div className="col-span-2 sm:col-span-3">
                <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
                  {t.layout.rowNamePlaceholder}
                </label>
                <input
                  type="text"
                  value={row.name}
                  onChange={(e) => updateRow(row.id, { name: e.target.value })}
                  className="min-h-[36px] w-full rounded-lg border border-[#D6CFC2] px-2 text-xs font-medium outline-none focus:border-teal-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
                  {t.layout.layoutType}
                </label>
                <select
                  value={row.layoutType}
                  onChange={(e) =>
                    updateRow(row.id, {
                      layoutType: e.target.value as RowLayoutType,
                    })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#D6CFC2] bg-white px-1.5 text-xs outline-none focus:border-teal-700"
                >
                  <option value="double">{t.layout.typeDoubleShort}</option>
                  <option value="single">{t.layout.typeSingleShort}</option>
                  <option value="cabin">{t.layout.typeCabinShort}</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
                  {row.layoutType === "double"
                    ? t.layout.seatsPerSide
                    : t.layout.seatsPerRowLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={row.seatsPerSide}
                  onChange={(e) =>
                    updateRow(row.id, {
                      seatsPerSide: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#D6CFC2] px-2 text-xs outline-none focus:border-teal-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
                  Start # ({totalInRow} seats)
                </label>
                <input
                  type="number"
                  min={1}
                  value={row.seatStart}
                  onChange={(e) =>
                    updateRow(row.id, {
                      seatStart: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="min-h-[36px] w-full rounded-lg border border-[#D6CFC2] px-2 text-xs outline-none focus:border-teal-700"
                />
              </div>

              <div className="col-span-1 sm:col-span-2">
                <label className="mb-0.5 block text-[10px] font-semibold text-[#57534E]">
                  {block.seatPrefix}
                  {row.seatStart}–{block.seatPrefix}
                  {endNum}
                </label>
                <input
                  type="text"
                  value={row.sectionLabel ?? ""}
                  onChange={(e) =>
                    updateRow(row.id, { sectionLabel: e.target.value })
                  }
                  placeholder={t.layout.rowSectionPlaceholder}
                  className="min-h-[36px] w-full rounded-lg border border-[#D6CFC2] px-2 text-xs outline-none focus:border-teal-700"
                />
              </div>

              <div className="flex justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => handleRemoveRow(row.id)}
                  aria-label={t.layout.removeRowAria}
                  className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-700 transition hover:bg-[#FDF0F2]"
                >
                  <IconTrash className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
        >
          {savedNotice ? (
            <>
              <IconCheck className="h-3.5 w-3.5" />
              {t.common.saved}
            </>
          ) : (
            t.layout.saveLayoutBtn
          )}
        </button>
      </div>
    </div>
  );
}
