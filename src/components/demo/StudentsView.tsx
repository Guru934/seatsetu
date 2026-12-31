"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconCopy,
  IconEdit,
  IconEye,
  IconLink,
  IconMore,
  IconPhone,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconTrash,
  IconUpload,
  IconWhatsApp,
} from "@/components/Icons";
import {
  buildPortalLinkWhatsAppUrl,
  getPortalUrl,
} from "@/lib/attendance";
import {
  daysUntil,
  formatDateShort,
  formatDueBadge,
  formatINR,
} from "@/lib/date";
import { getStudentBalanceSummary } from "@/lib/payments";
import {
  formatStudentSeatLabel,
  getPhoneCallUrl,
  getShiftLabel,
  getWhatsAppChatUrl,
  getWhatsAppReminderUrl,
} from "@/lib/seat-utils";
import { AppState, Shift, Student } from "@/lib/types";

interface StudentsViewProps {
  state: AppState;
  canAdmission?: boolean;
  onAddStudent: () => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onResetPortalToken?: (student: Student) => void;
  onCopyToast?: (msg: string) => void;
  onOpenImport?: () => void;
  onToggleClaimsDisabled?: (student: Student, disabled: boolean) => void;
}

export function StudentsView({
  state,
  canAdmission = true,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onResetPortalToken,
  onCopyToast,
  onOpenImport,
  onToggleClaimsDisabled,
}: StudentsViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students } = state;

  async function handleCopyPortal(student: Student) {
    if (!student.portalToken) return;
    try {
      await navigator.clipboard.writeText(getPortalUrl(student.portalToken));
      onCopyToast?.(
        lang === "hinglish"
          ? `${student.name} ka portal link copy ho gaya.`
          : `Portal link copied for ${student.name}.`
      );
    } catch {
      // ignore clipboard errors
    }
  }
  const [query, setQuery] = useState("");
  const [shiftFilter, setShiftFilter] = useState<"all" | Shift>("all");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [openPortalMenuId, setOpenPortalMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!openPortalMenuId) return;
    const close = () => setOpenPortalMenuId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPortalMenuId(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [openPortalMenuId]);

  const overdueCount = useMemo(
    () => students.filter((s) => daysUntil(s.feeDueDate) < 0).length,
    [students]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...students]
      .filter((s) => (shiftFilter === "all" ? true : s.shift === shiftFilter))
      .filter((s) => (onlyOverdue ? daysUntil(s.feeDueDate) < 0 : true))
      .filter((s) => {
        if (!q) return true;
        const seatLabel = formatStudentSeatLabel(
          settings,
          s.blockId,
          s.seatNumber
        ).toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          String(s.seatNumber).includes(q) ||
          seatLabel.includes(q) ||
          s.examTarget.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const blockCompare = a.blockId.localeCompare(b.blockId);
        if (blockCompare !== 0) return blockCompare;
        return a.seatNumber - b.seatNumber;
      });
  }, [students, settings, query, shiftFilter, onlyOverdue]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.students.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {t.students.subtitle(students.length)}
          </p>
        </div>
        {canAdmission && (
          <div className="flex flex-wrap items-center gap-2">
            {onOpenImport && (
              <button
                type="button"
                onClick={onOpenImport}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-teal-700 bg-[#EEF6F4] px-3.5 text-xs font-semibold text-[#115E59] transition hover:bg-[#DCECE9] sm:text-sm"
              >
                <IconUpload className="h-4 w-4" />
                {lang === "hinglish" ? "Import karein" : "Import"}
              </button>
            )}
            <button
              type="button"
              onClick={onAddStudent}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <IconPlus className="h-4 w-4" />
              {t.students.addStudent}
            </button>
          </div>
        )}
      </div>

      {/* Search + Shift Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.students.searchPlaceholder}
            className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] pl-9 pr-3 text-sm outline-none transition focus:border-teal-700 focus:bg-white focus:ring-2 focus:ring-teal-700/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShiftFilter("all")}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
              shiftFilter === "all"
                ? "bg-teal-700 text-white"
                : "border border-[#E7E2D9] bg-[#FAF7F2] text-[#44403C] hover:bg-[#F4EFE6]"
            }`}
          >
            {t.students.allShifts}
          </button>
          {settings.shifts.map((sh) => {
            const active = shiftFilter === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                onClick={() => setShiftFilter(sh.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                  active
                    ? "bg-teal-700 text-white"
                    : "border border-[#E7E2D9] bg-[#FAF7F2] text-[#44403C] hover:bg-[#F4EFE6]"
                }`}
              >
                {sh.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setOnlyOverdue((v) => !v)}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
              onlyOverdue
                ? "bg-rose-700 text-white"
                : overdueCount > 0
                ? "border border-rose-200 bg-[#FDF0F2] text-[#881337] hover:bg-rose-100"
                : "border border-[#E7E2D9] bg-[#FAF7F2] text-[#44403C] hover:bg-[#F4EFE6]"
            }`}
          >
            {t.students.overdueFilter(overdueCount)}
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6CFC2] bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#1C1917]">
            {t.students.emptyTitle}
          </p>
          <p className="mt-1 text-sm text-[#57534E]">
            {t.students.emptySub}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {(query || shiftFilter !== "all" || onlyOverdue) && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setShiftFilter("all");
                  setOnlyOverdue(false);
                }}
                className="min-h-[40px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-sm font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
              >
                {t.students.clearFilter}
              </button>
            )}
            <button
              type="button"
              onClick={onAddStudent}
              className="min-h-[40px] rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {t.students.addStudent}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E7E2D9] bg-[#FAF7F2] text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-3">{t.students.colStudent}</th>
                    <th className="whitespace-nowrap px-3 py-3">{t.students.colSeatShift}</th>
                    <th className="whitespace-nowrap px-3 py-3">{t.students.colFee}</th>
                    <th className="whitespace-nowrap px-3 py-3">{t.students.colDue}</th>
                    <th className="whitespace-nowrap px-3 py-3 text-right">{t.students.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E2D9]">
                  {filtered.map((student) => {
                    const diff = daysUntil(student.feeDueDate);
                    const seatLabel = formatStudentSeatLabel(
                      settings,
                      student.blockId,
                      student.seatNumber,
                      true,
                      true
                    );
                    return (
                      <tr
                        key={student.id}
                        className={`transition ${
                          diff < 0
                            ? "bg-[#FDF0F2]/60 hover:bg-[#FDF0F2]"
                            : "hover:bg-[#FAF7F2]/70"
                        }`}
                      >
                        <td className="px-3 py-2.5 align-top">
                          <p className="font-semibold text-[#1C1917]">
                            {student.name}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#57534E]">
                            <span className="whitespace-nowrap">+91 {student.phone}</span>
                            {student.examTarget && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-1.5 py-0 text-[10px] font-semibold text-[#115E59]">
                                  {student.examTarget}
                                </span>
                              </>
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#78716C]">
                            {t.students.joinedPrefix} {formatDateShort(student.joinDate)}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <span className="inline-flex items-center whitespace-nowrap rounded-lg border border-[#E7E2D9] bg-[#FAF7F2] px-2 py-0.5 text-xs font-semibold text-[#1C1917]">
                            {seatLabel}
                          </span>
                          <p className="mt-1 text-xs font-medium text-[#57534E]">
                            {getShiftLabel(settings, student.shift)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 align-top font-semibold text-[#1C1917]">
                          {(() => {
                            const bal = getStudentBalanceSummary(student);
                            return (
                              <>
                                <span>{formatINR(bal.monthlyFee)}</span>
                                {bal.hasPartialOrDiscount && (
                                  <span className="mt-0.5 block text-[11px] font-medium text-[#92400E]">
                                    {t.fees.paidSoFar} {formatINR(bal.paidTowardsDue)}
                                    {bal.discountAmount > 0
                                      ? ` · -${formatINR(bal.discountAmount)}`
                                      : ""}{" "}
                                    · {t.fees.balanceDue} {formatINR(bal.balanceDue)}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 align-top">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                              diff < 0
                                ? "bg-[#FDF0F2] text-[#881337]"
                                : diff <= 3
                                ? "bg-[#FEF6E4] text-[#92400E]"
                                : "bg-[#EFFAF5] text-[#065F46]"
                            }`}
                          >
                            {formatDueBadge(student.feeDueDate, lang)}
                          </span>
                          <p className="mt-0.5 text-[11px] text-[#57534E]">
                            {formatDateShort(student.feeDueDate)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 align-top">
                          <div className="flex flex-nowrap items-center justify-end gap-1">
                            <a
                              href={getPhoneCallUrl(student.phone)}
                              title={lang === "hinglish" ? "Call karein" : "Call"}
                              aria-label={`Call ${student.name}`}
                              className="rounded-lg border border-[#D6CFC2] bg-white p-1.5 text-[#44403C] transition hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                            >
                              <IconPhone className="h-4 w-4" />
                            </a>
                            <a
                              href={getWhatsAppChatUrl(student.phone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={
                                lang === "hinglish"
                                  ? "WhatsApp chat"
                                  : "WhatsApp chat"
                              }
                              aria-label={`WhatsApp chat with ${student.name}`}
                              className="rounded-lg border border-emerald-200 bg-[#EFFAF5] p-1.5 text-[#065F46] transition hover:bg-emerald-100"
                            >
                              <IconWhatsApp className="h-4 w-4" />
                            </a>
                            {student.portalToken && (
                              <>
                                <a
                                  href={getPortalUrl(student.portalToken)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={
                                    lang === "hinglish"
                                      ? "Portal preview dekhein"
                                      : "Preview student portal"
                                  }
                                  aria-label="Preview student portal"
                                  className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#CCE3DF] bg-white px-2 text-[11px] font-semibold text-[#115E59] transition hover:bg-[#EEF6F4]"
                                >
                                  <IconEye className="h-3.5 w-3.5" />
                                  <span className="hidden xl:inline">Preview</span>
                                </a>
                                <a
                                  href={buildPortalLinkWhatsAppUrl(
                                    student,
                                    getPortalUrl(student.portalToken),
                                    settings,
                                    lang
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={
                                    lang === "hinglish"
                                      ? "Share Portal (WhatsApp naye tab me)"
                                      : "Share Portal on WhatsApp (opens new tab)"
                                  }
                                  aria-label="Share Portal on WhatsApp"
                                  className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#CCE3DF] bg-[#EEF6F4] px-2 text-[11px] font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
                                >
                                  <IconLink className="h-3.5 w-3.5" />
                                  <span className="hidden xl:inline">Share Portal</span>
                                </a>
                              </>
                            )}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenPortalMenuId((curr) =>
                                    curr === `desk-${student.id}`
                                      ? null
                                      : `desk-${student.id}`
                                  );
                                }}
                                title={
                                  lang === "hinglish"
                                    ? "More options"
                                    : "More options"
                                }
                                aria-label="More options"
                                className="rounded-lg border border-[#D6CFC2] bg-white p-1.5 text-[#57534E] transition hover:bg-[#FAF7F2]"
                              >
                                <IconMore className="h-4 w-4" />
                              </button>
                              {openPortalMenuId === `desk-${student.id}` && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 z-20 mt-1 w-44 rounded-xl border border-[#E7E2D9] bg-white p-1.5 shadow-lg"
                                >
                                  <a
                                    href={getWhatsAppReminderUrl(
                                      student,
                                      settings,
                                      lang
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setOpenPortalMenuId(null)}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#92400E] hover:bg-[#FEF6E4]"
                                  >
                                    <IconWhatsApp className="h-3.5 w-3.5" />
                                    {lang === "hinglish"
                                      ? "Fee reminder WA"
                                      : "Fee reminder WA"}
                                  </a>
                                  {student.portalToken && (
                                    <a
                                      href={getPortalUrl(student.portalToken)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => setOpenPortalMenuId(null)}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#115E59] hover:bg-[#EEF6F4]"
                                    >
                                      <IconEye className="h-3.5 w-3.5 text-teal-700" />
                                      {lang === "hinglish"
                                        ? "Portal dekhein"
                                        : "Preview portal"}
                                    </a>
                                  )}
                                  {student.portalToken && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleCopyPortal(student);
                                        setOpenPortalMenuId(null);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#1C1917] hover:bg-[#FAF7F2]"
                                    >
                                      <IconCopy className="h-3.5 w-3.5 text-teal-700" />
                                      {lang === "hinglish"
                                        ? "Portal link copy"
                                        : "Copy portal link"}
                                    </button>
                                  )}
                                  {student.portalToken && onResetPortalToken && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onResetPortalToken(student);
                                        setOpenPortalMenuId(null);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#44403C] hover:bg-[#FAF7F2]"
                                    >
                                      <IconRefresh className="h-3.5 w-3.5 text-[#57534E]" />
                                      {lang === "hinglish"
                                        ? "Portal link reset"
                                        : "Reset portal link"}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                            {canAdmission && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditStudent(student)}
                                  title={t.students.editAria}
                                  aria-label={t.students.editAria}
                                  className="rounded-lg border border-[#D6CFC2] bg-white p-1.5 text-[#44403C] transition hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                                >
                                  <IconEdit className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteStudent(student)}
                                  title={t.students.deleteAria}
                                  aria-label={t.students.deleteAria}
                                  className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-700 transition hover:bg-[#FDF0F2]"
                                >
                                  <IconTrash className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((student) => {
              const diff = daysUntil(student.feeDueDate);
              const seatLabel = formatStudentSeatLabel(
                settings,
                student.blockId,
                student.seatNumber,
                true,
                true
              );
              return (
                <div
                  key={student.id}
                  className={`rounded-2xl border p-4 ${
                    diff < 0
                      ? "border-rose-300 bg-[#FDF0F2]/60"
                      : "border-[#E7E2D9] bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1C1917]">
                        {student.name}
                      </p>
                      <p className="text-xs text-[#57534E]">
                        +91 {student.phone} · {student.examTarget}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        diff < 0
                          ? "bg-rose-100 text-[#881337]"
                          : diff <= 3
                          ? "bg-[#FEF6E4] text-[#92400E]"
                          : "bg-[#EFFAF5] text-[#065F46]"
                      }`}
                    >
                      {formatDueBadge(student.feeDueDate, lang)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#44403C]">
                    <span className="rounded-md border border-[#E7E2D9] bg-[#FAF7F2] px-2 py-0.5 font-semibold text-[#1C1917]">
                      {t.common.seat} {seatLabel}
                    </span>
                    <span className="rounded-md border border-[#CCE3DF] bg-[#EEF6F4] px-2 py-0.5 font-medium text-[#115E59]">
                      {getShiftLabel(settings, student.shift)}
                    </span>
                    <span className="font-semibold text-[#1C1917]">
                      {formatINR(student.monthlyFee)}
                      {t.common.perMonth}
                    </span>
                    {(() => {
                      const bal = getStudentBalanceSummary(student);
                      const dueDateShort = formatDateShort(student.feeDueDate);
                      if (diff < 0 || diff <= 7 || bal.hasPartialOrDiscount) {
                        return (
                          <span
                            className={`rounded-md px-2 py-0.5 font-semibold ${
                              diff < 0
                                ? "bg-rose-100 text-[#881337]"
                                : "bg-[#FEF6E4] text-[#92400E]"
                            }`}
                          >
                            {lang === "hinglish"
                              ? `Baki ${dueDateShort} · ${formatINR(bal.balanceDue)}`
                              : `Due ${dueDateShort} · ${formatINR(bal.balanceDue)}`}
                          </span>
                        );
                      }
                      return (
                        <span className="rounded-md bg-[#EFFAF5] px-2 py-0.5 font-semibold text-[#065F46]">
                          {lang === "hinglish"
                            ? `${dueDateShort} tak paid`
                            : `Paid up to ${dueDateShort}`}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-[#E7E2D9] pt-3">
                    <div className="flex flex-nowrap items-center gap-1.5">
                      <a
                        href={getPhoneCallUrl(student.phone)}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-2.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                      >
                        <IconPhone className="h-3.5 w-3.5 shrink-0" />
                        <span>Call</span>
                      </a>
                      <a
                        href={getWhatsAppChatUrl(student.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-[#EFFAF5] px-2.5 text-xs font-semibold text-[#065F46] transition hover:bg-emerald-100"
                      >
                        <IconWhatsApp className="h-4 w-4 shrink-0" />
                        <span>Chat</span>
                      </a>
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenPortalMenuId((curr) =>
                              curr === `mob-${student.id}`
                                ? null
                                : `mob-${student.id}`
                            );
                          }}
                          className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#D6CFC2] bg-white text-[#57534E]"
                          aria-label="More options"
                        >
                          <IconMore className="h-4 w-4" />
                        </button>
                        {openPortalMenuId === `mob-${student.id}` && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 bottom-11 z-20 w-44 rounded-xl border border-[#E7E2D9] bg-white p-1.5 shadow-lg"
                          >
                            <a
                              href={getWhatsAppReminderUrl(
                                student,
                                settings,
                                lang
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setOpenPortalMenuId(null)}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#92400E] hover:bg-[#FEF6E4]"
                            >
                              <IconWhatsApp className="h-3.5 w-3.5" />
                              Fee reminder WA
                            </a>
                            {student.portalToken && (
                              <a
                                href={getPortalUrl(student.portalToken)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => setOpenPortalMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#115E59] hover:bg-[#EEF6F4]"
                              >
                                <IconEye className="h-3.5 w-3.5 text-teal-700" />
                                Preview
                              </a>
                            )}
                            {student.portalToken && (
                              <button
                                type="button"
                                onClick={() => {
                                  handleCopyPortal(student);
                                  setOpenPortalMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#1C1917] hover:bg-[#FAF7F2]"
                              >
                                <IconCopy className="h-3.5 w-3.5 text-teal-700" />
                                {lang === "hinglish"
                                  ? "Portal link copy"
                                  : "Copy portal link"}
                              </button>
                            )}
                            {student.portalToken && onResetPortalToken && (
                              <button
                                type="button"
                                onClick={() => {
                                  onResetPortalToken(student);
                                  setOpenPortalMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#44403C] hover:bg-[#FAF7F2]"
                              >
                                <IconRefresh className="h-3.5 w-3.5 text-[#57534E]" />
                                {lang === "hinglish"
                                  ? "Portal link reset"
                                  : "Reset portal link"}
                              </button>
                            )}
                            {canAdmission && (
                              <>
                                <div className="my-1 border-t border-[#E7E2D9]" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenPortalMenuId(null);
                                    onEditStudent(student);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#1C1917] hover:bg-[#FAF7F2]"
                                >
                                  <IconEdit className="h-3.5 w-3.5 text-[#57534E]" />
                                  {t.students.editAria}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenPortalMenuId(null);
                                    onDeleteStudent(student);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-700 hover:bg-[#FDF0F2]"
                                >
                                  <IconTrash className="h-3.5 w-3.5" />
                                  {t.students.deleteAria}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {student.portalToken && (
                      <div className="flex flex-nowrap items-center gap-1.5">
                        <a
                          href={getPortalUrl(student.portalToken)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#CCE3DF] bg-white px-2.5 text-xs font-semibold text-[#115E59]"
                          aria-label="Preview student portal"
                        >
                          <IconEye className="h-3.5 w-3.5 shrink-0" />
                          <span>Preview</span>
                        </a>
                        <a
                          href={buildPortalLinkWhatsAppUrl(
                            student,
                            getPortalUrl(student.portalToken),
                            settings,
                            lang
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 text-xs font-semibold text-[#115E59]"
                          aria-label="Share Portal on WhatsApp"
                        >
                          <IconLink className="h-3.5 w-3.5 shrink-0" />
                          <span>Share Portal</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
