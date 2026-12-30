"use client";

import React, { useMemo, useRef, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconCheck,
  IconDownload,
  IconUpload,
} from "@/components/Icons";
import { formatDateShort, formatINR } from "@/lib/date";
import { getShiftLabel } from "@/lib/seat-utils";
import {
  buildImportPreview,
  buildStudentImportTemplateCSV,
  getSampleImportText,
} from "@/lib/student-import";
import { generatePortalToken } from "@/lib/attendance";
import { generateId } from "@/lib/store";
import { LibrarySettings, Student } from "@/lib/types";

interface StudentImportPanelProps {
  settings: LibrarySettings;
  existingStudents: Student[];
  isDemo?: boolean;
  onImport: (students: Student[]) => Promise<void> | void;
  onCancel?: () => void;
  cancelLabel?: string;
}

export function StudentImportPanel({
  settings,
  existingStudents,
  isDemo = false,
  onImport,
  onCancel,
  cancelLabel,
}: StudentImportPanelProps) {
  const { lang } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rawText, setRawText] = useState("");
  const [autoAssignSeat, setAutoAssignSeat] = useState(true);
  const [fileName, setFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(
    () =>
      buildImportPreview({
        rawText,
        settings,
        existingStudents,
        autoAssignSeat,
      }),
    [rawText, settings, existingStudents, autoAssignSeat]
  );

  function handleDownloadTemplate() {
    const csv = buildStudentImportTemplateCSV(settings);
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "seatsetu-students-template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setRawText(content);
    };
    reader.onerror = () => {
      setError(
        lang === "hinglish"
          ? "File read nahi ho saki. CSV file upload karein."
          : "Could not read file. Please upload a valid CSV file."
      );
    };
    reader.readAsText(file);
  }

  function handleLoadSample() {
    setFileName("sample-old-students.csv");
    setRawText(getSampleImportText(settings, existingStudents));
    setError(null);
  }

  async function handleConfirmImport() {
    if (preview.validStudents.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const toCreate: Student[] = preview.validStudents.map((item) => ({
        id: generateId("st"),
        name: item.name,
        phone: item.phone,
        blockId: item.blockId,
        seatNumber: item.seatNumber,
        seatId: item.seatId,
        shift: item.shift,
        monthlyFee: item.monthlyFee,
        joinDate: item.joinDate,
        feeDueDate: item.feeDueDate,
        examTarget: item.examTarget,
        portalToken: isDemo
          ? `demo-token-${Math.random().toString(36).slice(2, 10)}`
          : generatePortalToken(),
      }));
      await onImport(toCreate);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === "hinglish"
          ? "Import fail ho gaya. Dobara try karein."
          : "Import failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top actions: Template download + File upload + Demo sample */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
        >
          <IconDownload className="h-3.5 w-3.5 text-teal-700" />
          {lang === "hinglish" ? "CSV Template download" : "Download CSV template"}
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-teal-700 bg-[#EEF6F4] px-3 text-xs font-semibold text-[#115E59] transition hover:bg-[#DCECE9]"
        >
          <IconUpload className="h-3.5 w-3.5" />
          {lang === "hinglish" ? "CSV file upload karein" : "Upload CSV file"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          onChange={handleFileUpload}
          className="hidden"
        />

        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 text-xs font-semibold text-[#92400E] transition hover:bg-[#FDEFC7]"
        >
          {lang === "hinglish" ? "Sample data load karein" : "Try sample data"}
        </button>
      </div>

      {fileName && (
        <p className="text-[11px] font-medium text-[#0F766E]">
          {lang === "hinglish" ? "Loaded:" : "Loaded:"} {fileName}
        </p>
      )}

      {/* Copy-paste textarea */}
      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[#44403C]">
            {lang === "hinglish"
              ? "Ya Excel / Google Sheet se copy-paste karein"
              : "Or paste rows from Excel / Google Sheets"}
          </label>
          {rawText && (
            <button
              type="button"
              onClick={() => {
                setRawText("");
                setFileName(null);
              }}
              className="text-[11px] font-semibold text-rose-700 hover:underline"
            >
              {lang === "hinglish" ? "Clear" : "Clear"}
            </button>
          )}
        </div>
        <textarea
          rows={4}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={
            lang === "hinglish"
              ? "Naam, Mobile, Shift, Seat number, Fee, Due date, Exam\nRavi Kumar, 9876500101, Morning, , 600, 2027-01-30, BPSC"
              : "Naam, Mobile, Shift, Seat number, Fee, Due date, Exam\nRavi Kumar, 9876500101, Morning, , 600, 2027-01-30, BPSC"
          }
          className="w-full rounded-xl border border-[#D6CFC2] bg-white px-3 py-2 font-mono text-[11px] text-[#1C1917] outline-none focus:border-teal-700"
        />
        <p className="mt-1 text-[10px] text-[#78716C]">
          {lang === "hinglish"
            ? "Columns: Naam, Mobile, Shift, Seat number (optional), Fee (optional), Due date (optional), Exam (optional)."
            : "Columns: Naam, Mobile, Shift, Seat number (optional), Fee (optional), Due date (optional), Exam (optional)."}
        </p>
      </div>

      {/* Auto-assign seat toggle */}
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2.5 text-xs">
        <input
          type="checkbox"
          checked={autoAssignSeat}
          onChange={(e) => setAutoAssignSeat(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[#D6CFC2] text-teal-700 focus:ring-teal-700"
        />
        <span>
          <span className="block font-semibold text-[#1C1917]">
            {lang === "hinglish"
              ? "Seat number khaali ho toh auto-assign karein"
              : "Auto-assign empty seat when Seat number is blank"}
          </span>
          <span className="text-[11px] text-[#57534E]">
            {lang === "hinglish"
              ? "Smart assign se half-booked ya khaali seat apne aap mil jayegi."
              : "Smart assign automatically picks open/half-booked seats without conflicts."}
          </span>
        </span>
      </label>

      {/* Preview Table */}
      {preview.rows.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-[#EFFAF5] px-2.5 py-0.5 text-[#065F46]">
              {lang === "hinglish"
                ? `${preview.validCount} sahi`
                : `${preview.validCount} valid`}
            </span>
            {preview.errorCount > 0 && (
              <span className="rounded-full bg-[#FDF0F2] px-2.5 py-0.5 text-[#881337]">
                {lang === "hinglish"
                  ? `${preview.errorCount} galti`
                  : `${preview.errorCount} error`}
              </span>
            )}
            {preview.duplicateCount > 0 && (
              <span className="rounded-full bg-[#FEF6E4] px-2.5 py-0.5 text-[#92400E]">
                {lang === "hinglish"
                  ? `${preview.duplicateCount} duplicate`
                  : `${preview.duplicateCount} duplicate`}
              </span>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto rounded-xl border border-[#E7E2D9] bg-white">
            <div className="divide-y divide-[#E7E2D9]">
              {preview.rows.map((row) => {
                const isValid = row.status === "valid";
                const isDup = row.status === "duplicate";
                return (
                  <div
                    key={`${row.rowNumber}-${row.raw.rawMobile}-${row.raw.rawName}`}
                    className={`px-3 py-2 text-xs ${
                      isValid
                        ? "bg-[#EFFAF5]/55"
                        : isDup
                        ? "bg-[#FEF6E4]/65"
                        : "bg-[#FDF0F2]/75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1C1917]">
                          <span className="mr-1.5 text-[10px] font-normal text-[#78716C]">
                            #{row.rowNumber}
                          </span>
                          {row.raw.rawName || "—"}
                          <span className="ml-2 font-mono text-[11px] font-normal text-[#57534E]">
                            {row.raw.rawMobile || "—"}
                          </span>
                        </p>
                        {isValid && row.resolved ? (
                          <p className="mt-0.5 text-[11px] text-[#065F46]">
                            {getShiftLabel(settings, row.resolved.shift)} · Seat{" "}
                            <span className="font-bold">
                              {row.resolved.seatLabel}
                            </span>
                            {row.autoAssignedSeat ? " (auto)" : ""} ·{" "}
                            {formatINR(row.resolved.monthlyFee)} · Due{" "}
                            {formatDateShort(row.resolved.feeDueDate)} ·{" "}
                            {row.resolved.examTarget}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] font-medium text-[#881337]">
                            {row.errors
                              .map((err) =>
                                lang === "hinglish"
                                  ? err.messageHinglish
                                  : err.messageEn
                              )
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isValid
                            ? "bg-emerald-200/70 text-[#065F46]"
                            : isDup
                            ? "bg-amber-200/70 text-[#92400E]"
                            : "bg-rose-200/70 text-[#881337]"
                        }`}
                      >
                        {isValid
                          ? lang === "hinglish"
                            ? "Sahi"
                            : "Valid"
                          : isDup
                          ? lang === "hinglish"
                            ? "Duplicate"
                            : "Duplicate"
                          : lang === "hinglish"
                          ? "Galti"
                          : "Error"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-[#FDF0F2] p-3 text-xs font-medium text-[#881337]">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Footer actions */}
      <div className="flex gap-2.5 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] bg-white text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
          >
            {cancelLabel || (lang === "hinglish" ? "Band karein" : "Cancel")}
          </button>
        )}
        <button
          type="button"
          disabled={submitting || preview.validCount === 0}
          onClick={handleConfirmImport}
          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <IconCheck className="h-4 w-4" />
          {submitting
            ? lang === "hinglish"
              ? "Import ho raha hai..."
              : "Importing..."
            : lang === "hinglish"
            ? `${preview.validCount} sahi students import karein`
            : `Import ${preview.validCount} valid students`}
        </button>
      </div>
    </div>
  );
}
