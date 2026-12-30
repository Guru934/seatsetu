"use client";

import React from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatRangeLabel, getRowSeatNumbers, getRowSides } from "@/lib/layout";
import { SeatRow } from "@/lib/types";

interface LayoutPreviewProps {
  rows: SeatRow[];
  seatPrefix: string;
  maxPreviewRows?: number;
}

export function LayoutPreview({
  rows,
  seatPrefix,
  maxPreviewRows = 6,
}: LayoutPreviewProps) {
  const { t } = useLanguage();
  const visibleRows = rows.slice(0, maxPreviewRows);
  const hiddenCount = Math.max(0, rows.length - visibleRows.length);

  if (rows.length === 0) return null;

  return (
    <div className="space-y-3">
      {visibleRows.map((row) => {
        const { sideA, sideB } = getRowSides(row);
        const allNums = getRowSeatNumbers(row);
        const rangeText = formatRangeLabel(seatPrefix, allNums);

        if (row.layoutType === "double") {
          return (
            <div
              key={row.id}
              className="overflow-x-auto rounded-xl border border-[#E7E2D9] bg-white p-2.5"
            >
              <div className="min-w-max space-y-1.5">
                {/* Side A */}
                <div className="flex items-center gap-1">
                  {sideA.map((num) => (
                    <span
                      key={num}
                      className="flex h-7 min-w-[30px] items-center justify-center rounded-md border border-dashed border-emerald-600 bg-[#EFFAF5] px-1 text-[10px] font-semibold text-[#065F46]"
                    >
                      {seatPrefix}
                      {num}
                    </span>
                  ))}
                </div>

                {/* Table strip */}
                <div className="flex items-center justify-between gap-2 rounded-md border border-[#D6CFC2] bg-[#F4EFE6] px-2.5 py-1 text-[10px] font-semibold text-[#44403C]">
                  <span>{t.layout.tableRange(row.name, rangeText)}</span>
                  {row.sectionLabel && (
                    <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-semibold text-teal-800">
                      {row.sectionLabel}
                    </span>
                  )}
                </div>

                {/* Side B (reversed) */}
                <div className="flex items-center gap-1">
                  {sideB.map((num) => (
                    <span
                      key={num}
                      className="flex h-7 min-w-[30px] items-center justify-center rounded-md border border-dashed border-emerald-600 bg-[#EFFAF5] px-1 text-[10px] font-semibold text-[#065F46]"
                    >
                      {seatPrefix}
                      {num}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        }

        if (row.layoutType === "cabin") {
          return (
            <div
              key={row.id}
              className="overflow-x-auto rounded-xl border border-[#E7E2D9] bg-white p-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-[#44403C]">
                <span>{t.layout.tableRange(row.name, rangeText)}</span>
                {row.sectionLabel && (
                  <span className="rounded bg-[#F4EFE6] px-1.5 py-0.5 text-[9px] font-semibold text-teal-800">
                    {row.sectionLabel}
                  </span>
                )}
              </div>
              <div className="flex min-w-max items-stretch divide-x-2 divide-[#A8A29E] overflow-hidden rounded-lg border-2 border-[#A8A29E]">
                {sideA.map((num) => (
                  <span
                    key={num}
                    className="flex h-8 min-w-[34px] items-center justify-center bg-[#EFFAF5] px-1 text-[10px] font-semibold text-[#065F46]"
                  >
                    {seatPrefix}
                    {num}
                  </span>
                ))}
              </div>
            </div>
          );
        }

        // single wall row
        return (
          <div
            key={row.id}
            className="overflow-x-auto rounded-xl border border-[#E7E2D9] bg-white p-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-[#44403C]">
              <span>{t.layout.tableRange(row.name, rangeText)}</span>
              <span className="text-[9px] uppercase tracking-wide text-[#57534E]">
                {t.layout.wallLabel}
              </span>
            </div>
            <div className="min-w-max border-t-4 border-[#A8A29E] pt-1.5">
              <div className="flex items-center gap-1">
                {sideA.map((num) => (
                  <span
                    key={num}
                    className="flex h-7 min-w-[30px] items-center justify-center rounded-md border border-dashed border-emerald-600 bg-[#EFFAF5] px-1 text-[10px] font-semibold text-[#065F46]"
                  >
                    {seatPrefix}
                    {num}
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      })}

      {hiddenCount > 0 && (
        <p className="text-center text-[11px] font-medium text-[#57534E]">
          +{hiddenCount} more {hiddenCount === 1 ? "row" : "rows"}
        </p>
      )}
    </div>
  );
}
