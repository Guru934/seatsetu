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
} from "@/components/Icons";
import { DEMO_JOIN_CODE, getJoinUrl } from "@/lib/join-utils";
import { buildQrPosterPrintHtml, printHtmlSafely } from "@/lib/print";
import { downloadQrPosterPng } from "@/lib/qr-poster";
import { LibrarySettings } from "@/lib/types";

interface QrPosterCardProps {
  settings: LibrarySettings;
  isDemo?: boolean;
}

export function QrPosterCard({ settings, isDemo = false }: QrPosterCardProps) {
  const { t, lang } = useLanguage();
  const isHi = lang === "hinglish";
  const joinCode = isDemo
    ? settings.joinCode?.trim() || DEMO_JOIN_CODE
    : (settings.joinCode || "").trim();
  const [joinUrl, setJoinUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!joinCode) {
      setJoinUrl("");
      setQrDataUrl(null);
      return;
    }
    const url = getJoinUrl(joinCode);
    setJoinUrl(url);
    QRCode.toDataURL(url, {
      width: 1024,
      margin: 2,
      color: {
        dark: "#1C1917",
        light: "#FFFFFF",
      },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(null));
  }, [joinCode]);

  async function handleCopy() {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleDownload() {
    if (!qrDataUrl || !joinCode) return;
    void downloadQrPosterPng({
      filename: `${joinCode}-admission-poster.png`,
      badge: "Admission QR",
      libraryName: settings.libraryName,
      libraryArea: [settings.area, settings.city].filter(Boolean).join(", "),
      qrDataUrl,
      headline: t.qrPoster.posterHeadline,
      subline: t.qrPoster.posterSub,
      urlText: joinUrl,
    });
  }

  function handlePrint() {
    if (!qrDataUrl) return;
    printHtmlSafely(
      buildQrPosterPrintHtml({
        badge: "Admission QR",
        libraryName: settings.libraryName,
        libraryArea: [settings.area, settings.city].filter(Boolean).join(", "),
        qrDataUrl,
        headline: t.qrPoster.posterHeadline,
        subline: t.qrPoster.posterSub,
        urlText: joinUrl,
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
              {t.qrPoster.title}
            </h2>
            <p className="text-xs text-[#57534E]">{t.qrPoster.subtitle}</p>
          </div>
        </div>
        {isDemo && (
          <span className="rounded-full border border-[#F3DFB6] bg-[#FEF6E4] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
            {t.qrPoster.demoBadge}
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-5 sm:grid-cols-12 sm:items-center">
        {!isDemo && !joinCode && (
          <div className="rounded-xl border border-amber-200 bg-[#FEF6E4] px-3 py-2 text-xs font-medium text-[#92400E] sm:col-span-12">
            {isHi
              ? "Is library ka join code abhi load nahi hua hai. Page refresh karein ya library settings check karein."
              : "This library's join code is not loaded yet. Please refresh the page or check library settings."}
          </div>
        )}
        {/* Printable Poster Box */}
        <div
          id="qr-poster-print"
          className="rounded-2xl border-2 border-[#E7E2D9] bg-[#FAF7F2] p-5 text-center sm:col-span-5"
        >
          <div className="inline-flex items-center justify-center gap-1.5">
            <SeatSetuMark className="h-4 w-4 shrink-0 print:h-6 print:w-6" />
            <p className="text-[11px] font-semibold uppercase tracking-widest text-teal-800 print:text-sm">
              SeatSetu
            </p>
          </div>
          <h3 className="font-display mt-1 text-xl font-semibold text-[#1C1917] print:text-3xl">
            {settings.libraryName}
          </h3>
          <p className="text-xs text-[#57534E] print:text-base">
            {settings.area}
            {settings.city ? `, ${settings.city}` : ""}
          </p>

          <div className="mx-auto mt-4 flex h-44 w-44 items-center justify-center rounded-2xl border border-[#E7E2D9] bg-white p-2 shadow-xs print:h-72 print:w-72 print:p-4">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${settings.libraryName}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-[#57534E]">
                {t.qrPoster.generating}
              </span>
            )}
          </div>

          <p className="mt-4 text-sm font-bold text-[#1C1917] print:mt-6 print:text-2xl">
            {t.qrPoster.posterHeadline}
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E] print:text-base">
            {t.qrPoster.posterSub}
          </p>
        </div>

        {/* Link & Actions */}
        <div className="space-y-3 sm:col-span-7 print:hidden">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.qrPoster.joinLinkLabel}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={joinUrl}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] px-3 text-xs font-medium text-[#1C1917] outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={!joinUrl}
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
            {joinUrl ? (
              <a
                href={joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                {t.qrPoster.openPage}
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white opacity-50"
              >
                {t.qrPoster.openPage}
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
          </div>

          <p className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#57534E]">
            {t.qrPoster.privacyNote}
          </p>
        </div>
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={isHi ? "QR Poster Print Preview" : "QR Poster Print Preview"}
        subtitle={settings.libraryName}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-[#115E59] bg-white p-6 text-center">
            <div className="inline-flex items-center justify-center gap-1.5">
              <SeatSetuMark className="h-5 w-5 shrink-0" />
              <p className="text-xs font-bold uppercase tracking-widest text-teal-800">
                SeatSetu · Admission QR
              </p>
            </div>
            <h3 className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
              {settings.libraryName}
            </h3>
            <p className="text-xs text-[#57534E]">
              {settings.area}
              {settings.city ? `, ${settings.city}` : ""}
            </p>
            {qrDataUrl && (
              <div className="mx-auto my-4 flex h-52 w-52 items-center justify-center rounded-2xl border border-[#E7E2D9] bg-white p-2">
                <img
                  src={qrDataUrl}
                  alt={`QR preview for ${settings.libraryName}`}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <p className="text-base font-bold text-[#1C1917]">
              {t.qrPoster.posterHeadline}
            </p>
            <p className="mt-1 text-xs text-[#57534E]">
              {t.qrPoster.posterSub}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {isHi ? "Band karein" : "Close"}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <IconPrinter className="h-4 w-4" />
              {isHi ? "Print karein" : "Print"}
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
