"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import { SeatSetuMark } from "@/components/Logo";
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconPrinter,
  IconQrCode,
  IconRefresh,
} from "@/components/Icons";
import {
  generateDemoAttendanceCode,
  getAttendUrl,
  getDemoStaticAttendanceCode,
} from "@/lib/attendance";
import { DEMO_JOIN_CODE } from "@/lib/join-utils";
import { buildQrPosterPrintHtml, printHtmlSafely } from "@/lib/print";
import { downloadQrPosterPng } from "@/lib/qr-poster";
import { formatLocation } from "@/lib/seat-utils";
import { getSupabaseClient } from "@/lib/supabase";
import { LibrarySettings } from "@/lib/types";

interface AttendanceQrCardProps {
  settings: LibrarySettings;
  libraryId?: string;
  isDemo?: boolean;
  onUpdateSettings?: (next: LibrarySettings, toastMessage?: string) => void;
  showRegenerate?: boolean;
}

export function AttendanceQrCard({
  settings,
  libraryId,
  isDemo = false,
  onUpdateSettings,
  showRegenerate = false,
}: AttendanceQrCardProps) {
  const { t, lang } = useLanguage();
  const initialJoinCode = isDemo
    ? settings.joinCode?.trim() || DEMO_JOIN_CODE
    : (settings.joinCode || "").trim();
  const demoFallbackCode = isDemo
    ? settings.attendanceCode || getDemoStaticAttendanceCode(initialJoinCode)
    : "";

  const [resolvedJoinCode, setResolvedJoinCode] =
    useState<string>(initialJoinCode);
  const [staticCode, setStaticCode] = useState<string>(demoFallbackCode);
  const [attendUrl, setAttendUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [regenMsg, setRegenMsg] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (isDemo) {
      setResolvedJoinCode(settings.joinCode?.trim() || DEMO_JOIN_CODE);
    } else if (settings.joinCode?.trim()) {
      setResolvedJoinCode(settings.joinCode.trim());
    }
  }, [isDemo, settings.joinCode]);

  const cacheKey =
    !isDemo && libraryId ? `seatsetu_att_qr_cache_${libraryId}` : null;

  async function loadCode() {
    if (isDemo) {
      const code = settings.joinCode?.trim() || DEMO_JOIN_CODE;
      setResolvedJoinCode(code);
      setStaticCode(
        settings.attendanceCode || getDemoStaticAttendanceCode(code)
      );
      setError(null);
      return;
    }

    if (!libraryId) {
      setStaticCode("");
      setError(
        lang === "hinglish"
          ? "Library load nahi hui hai. Page refresh karein."
          : "Library not loaded yet. Please refresh the page."
      );
      return;
    }

    // Read cached QR code immediately on reload so it renders without waiting for network
    let usedCache = false;
    if (cacheKey && typeof window !== "undefined") {
      try {
        const raw = window.sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { joinCode?: string; code?: string };
          if (parsed.joinCode && parsed.code) {
            setResolvedJoinCode(parsed.joinCode);
            setStaticCode(parsed.code);
            usedCache = true;
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    if (!usedCache) {
      setLoading(true);
    }
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const session = supabase
        ? (await supabase.auth.getSession()).data.session
        : null;
      if (!session?.access_token) {
        if (!usedCache) setStaticCode("");
        setError(
          lang === "hinglish" ? "Session expire ho gaya." : "Session expired."
        );
        return;
      }
      const res = await fetch(
        `/api/attendance/code?libraryId=${encodeURIComponent(libraryId)}`,
        {
          headers: { Authorization: `Bearer ${session.access_token}` },
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.code) {
        setStaticCode("");
        if (cacheKey && typeof window !== "undefined") {
          try {
            window.sessionStorage.removeItem(cacheKey);
          } catch {
            // ignore
          }
        }
        setError(
          data?.error ||
            (lang === "hinglish"
              ? "Migration 0008 apply hone ke baad attendance QR chalu hoga."
              : "Apply migration 0008 to enable static entrance QR code.")
        );
        return;
      }
      const freshJoinCode =
        typeof data.joinCode === "string" && data.joinCode.trim()
          ? data.joinCode.trim()
          : settings.joinCode?.trim() || "";
      if (!freshJoinCode) {
        setStaticCode("");
        setError(
          lang === "hinglish"
            ? "Library join code nahi mila. Settings save karke refresh karein."
            : "Library join code missing. Please save settings and refresh."
        );
        return;
      }
      setResolvedJoinCode(freshJoinCode);
      setStaticCode(data.code);
      if (cacheKey && typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            cacheKey,
            JSON.stringify({ joinCode: freshJoinCode, code: data.code })
          );
        } catch {
          // ignore
        }
      }
    } catch {
      if (!usedCache) {
        setStaticCode("");
        setError(
          lang === "hinglish"
            ? "Attendance QR code load nahi ho paya."
            : "Could not load attendance QR code."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenerate() {
    const confirmed = window.confirm(t.attendance.regenerateConfirm);
    if (!confirmed) return;

    setRegenMsg(null);
    setError(null);

    if (isDemo) {
      const nextCode = generateDemoAttendanceCode();
      setStaticCode(nextCode);
      onUpdateSettings?.(
        { ...settings, attendanceCode: nextCode },
        t.attendance.regeneratedToast
      );
      setRegenMsg(t.attendance.regeneratedToast);
      return;
    }

    if (!libraryId) {
      setError(
        lang === "hinglish"
          ? "Library load nahi hui hai. Page refresh karein."
          : "Library not loaded yet. Please refresh the page."
      );
      return;
    }

    setRegenerating(true);
    try {
      const supabase = getSupabaseClient();
      const session = supabase
        ? (await supabase.auth.getSession()).data.session
        : null;
      if (!session?.access_token) {
        setError(
          lang === "hinglish" ? "Session expire ho gaya." : "Session expired."
        );
        return;
      }
      const res = await fetch("/api/attendance/code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ libraryId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.code) {
        setError(
          data?.error ||
            (lang === "hinglish"
              ? "Code regenerate nahi ho paya."
              : "Could not regenerate attendance code.")
        );
        return;
      }
      const nextJoinCode =
        typeof data.joinCode === "string" && data.joinCode.trim()
          ? data.joinCode.trim()
          : resolvedJoinCode;
      if (nextJoinCode) {
        setResolvedJoinCode(nextJoinCode);
      }
      setStaticCode(data.code);
      if (cacheKey && nextJoinCode && typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            cacheKey,
            JSON.stringify({ joinCode: nextJoinCode, code: data.code })
          );
        } catch {
          // ignore
        }
      }
      setRegenMsg(t.attendance.regeneratedToast);
    } catch {
      setError(
        lang === "hinglish"
          ? "Network error. Dobara try karein."
          : "Network error. Please try again."
      );
    } finally {
      setRegenerating(false);
    }
  }

  useEffect(() => {
    loadCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemo, libraryId, settings.joinCode, settings.attendanceCode]);

  useEffect(() => {
    if (!resolvedJoinCode || !staticCode) {
      setAttendUrl("");
      setQrDataUrl(null);
      return;
    }
    const url = getAttendUrl(resolvedJoinCode, staticCode);
    setAttendUrl(url);
    QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#1C1917", light: "#FFFFFF" },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(null));
  }, [resolvedJoinCode, staticCode]);

  async function handleCopy() {
    if (!attendUrl) return;
    try {
      await navigator.clipboard.writeText(attendUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleDownload() {
    if (!qrDataUrl || !resolvedJoinCode) return;
    void downloadQrPosterPng({
      filename: `${resolvedJoinCode}-attendance-poster.png`,
      badge: t.attendance.posterBadge,
      libraryName: settings.libraryName,
      libraryArea: formatLocation(settings.area, settings.city),
      qrDataUrl,
      headline: t.attendance.posterHeadline,
      subline: t.attendance.posterSub,
      footerNote: t.attendance.posterOptionalNote,
      urlText: attendUrl,
    });
  }

  function handlePrint() {
    if (!qrDataUrl) return;
    printHtmlSafely(
      buildQrPosterPrintHtml({
        badge: t.attendance.posterBadge,
        libraryName: settings.libraryName,
        libraryArea: formatLocation(settings.area, settings.city),
        qrDataUrl,
        headline: t.attendance.posterHeadline,
        subline: t.attendance.posterSub,
        footerNote: t.attendance.posterOptionalNote,
        urlText: attendUrl,
      })
    );
  }

  return (
    <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF6F4] text-teal-800">
            <IconQrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.attendance.qrTitle}
            </h2>
            <p className="text-xs text-[#57534E]">{t.attendance.qrSubtitle}</p>
          </div>
        </div>
        <span className="rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#115E59]">
          {t.attendance.staticBadge}
        </span>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-[#FEF6E4] px-3 py-2 text-xs font-medium text-[#92400E]">
          {error}
        </div>
      )}

      {regenMsg && (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-[#EFFAF5] px-3 py-2 text-xs font-medium text-[#065F46]">
          {regenMsg}
        </div>
      )}

      <div className="mt-4 grid gap-5 sm:grid-cols-12 sm:items-center">
        {/* Printable Entrance QR Poster */}
        <div
          id="attendance-qr-poster"
          className="rounded-2xl border-2 border-[#E7E2D9] bg-[#FAF7F2] p-5 text-center sm:col-span-5"
        >
          <div className="inline-flex items-center justify-center gap-1.5">
            <SeatSetuMark className="h-4 w-4 shrink-0 print:h-6 print:w-6" />
            <p className="text-[11px] font-semibold uppercase tracking-widest text-teal-800 print:text-sm">
              SeatSetu · {t.attendance.posterBadge}
            </p>
          </div>
          <h3 className="font-display mt-1 text-xl font-semibold text-[#1C1917] print:text-3xl">
            {settings.libraryName}
          </h3>
          {(settings.area || settings.city) && (
            <p className="text-xs font-medium text-[#57534E] print:text-base">
              {formatLocation(settings.area, settings.city)}
            </p>
          )}

          <div className="mx-auto mt-4 flex h-44 w-44 items-center justify-center rounded-2xl border border-[#E7E2D9] bg-white p-2 shadow-xs print:h-72 print:w-72 print:p-4">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Static attendance QR for ${settings.libraryName}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-[#57534E]">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#CCE3DF] border-t-teal-700" />
                <span className="text-[11px] font-medium">
                  {t.qrPoster.generating}
                </span>
              </div>
            )}
          </div>

          <p className="mt-4 text-sm font-bold text-[#1C1917] print:mt-6 print:text-2xl">
            {t.attendance.posterHeadline}
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E] print:text-base">
            {t.attendance.posterSub}
          </p>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-teal-800 print:text-sm">
            {t.attendance.posterOptionalNote}
          </p>
        </div>

        {/* Link & Actions */}
        <div className="space-y-3 sm:col-span-7 print:hidden">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.attendance.qrLinkLabel}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={attendUrl}
                placeholder={
                  loading
                    ? lang === "hinglish"
                      ? "Link load ho raha hai..."
                      : "Loading link..."
                    : ""
                }
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] px-3 text-xs font-medium text-[#1C1917] outline-none placeholder:text-[#78716C]"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={!attendUrl || loading}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2] disabled:opacity-50"
              >
                {copied ? (
                  <>
                    <IconCheck className="h-3.5 w-3.5 text-emerald-700" />
                    {t.qrPoster.copied}
                  </>
                ) : (
                  <>
                    <IconCopy className="h-3.5 w-3.5" />
                    {t.qrPoster.copyLink}
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {attendUrl && !loading ? (
              <a
                href={attendUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                {t.attendance.openScanPage}
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white opacity-50"
              >
                {t.attendance.openScanPage}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              disabled={!qrDataUrl}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2] disabled:opacity-50"
            >
              <IconPrinter className="h-3.5 w-3.5" />
              {t.qrPoster.printPoster}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!qrDataUrl}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2] disabled:opacity-50"
            >
              <IconDownload className="h-3.5 w-3.5" />
              {t.qrPoster.downloadQr}
            </button>
            {showRegenerate && (
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={regenerating}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-300 bg-[#FEF6E4] px-3.5 text-xs font-semibold text-[#92400E] transition hover:bg-amber-100 disabled:opacity-50"
              >
                <IconRefresh
                  className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`}
                />
                {t.attendance.regenerateCodeBtn}
              </button>
            )}
          </div>

          <p className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#57534E]">
            {t.attendance.staticPosterNote}
          </p>
        </div>
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={
          lang === "hinglish"
            ? "Attendance QR Print Preview"
            : "Attendance QR Print Preview"
        }
        subtitle={settings.libraryName}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-[#115E59] bg-white p-6 text-center">
            <div className="inline-flex items-center justify-center gap-1.5">
              <SeatSetuMark className="h-5 w-5 shrink-0" />
              <p className="text-xs font-bold uppercase tracking-widest text-teal-800">
                SeatSetu · {t.attendance.posterBadge}
              </p>
            </div>
            <h3 className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
              {settings.libraryName}
            </h3>
            {(settings.area || settings.city) && (
              <p className="text-xs text-[#57534E]">
                {formatLocation(settings.area, settings.city)}
              </p>
            )}
            {qrDataUrl && (
              <div className="mx-auto my-4 flex h-52 w-52 items-center justify-center rounded-2xl border border-[#E7E2D9] bg-white p-2">
                <img
                  src={qrDataUrl}
                  alt={`Attendance QR preview for ${settings.libraryName}`}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <p className="text-base font-bold text-[#1C1917]">
              {t.attendance.posterHeadline}
            </p>
            <p className="mt-1 text-xs text-[#57534E]">
              {t.attendance.posterSub}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {lang === "hinglish" ? "Band karein" : "Close"}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <IconPrinter className="h-4 w-4" />
              {lang === "hinglish" ? "Print karein" : "Print"}
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
