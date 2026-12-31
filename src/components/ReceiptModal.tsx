"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import { IconPrinter, IconStar, IconWhatsApp } from "@/components/Icons";
import { formatDateFull, formatINR } from "@/lib/date";
import {
  buildReceiptPrintHtml,
  getSafeHttpUrl,
  printHtmlSafely,
} from "@/lib/print";
import { PaymentMethod } from "@/lib/types";

export interface ReceiptViewData {
  libraryName: string;
  libraryArea?: string;
  receiptNo: string;
  studentName: string;
  seatShiftLabel: string;
  amount: number;
  totalFee?: number;
  paidTotal?: number;
  balanceDue?: number;
  paidDate: string;
  periodLabel: string;
  method: PaymentMethod;
  isPartial?: boolean;
  discountAmount?: number;
  utrRef?: string;
  note?: string;
  collectedByName?: string;
  googleReviewUrl?: string;
}

interface ReceiptModalProps {
  receipt: ReceiptViewData | null;
  onClose: () => void;
  whatsappUrl?: string;
}

export function ReceiptModal({
  receipt,
  onClose,
  whatsappUrl,
}: ReceiptModalProps) {
  const { t, lang } = useLanguage();
  const isHi = lang === "hinglish";
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reviewQrDataUrl, setReviewQrDataUrl] = useState<string>("");

  const safeReviewUrl = getSafeHttpUrl(receipt?.googleReviewUrl);

  useEffect(() => {
    setPreviewOpen(false);
  }, [receipt]);

  useEffect(() => {
    let active = true;
    if (!safeReviewUrl) {
      setReviewQrDataUrl("");
      return;
    }
    QRCode.toDataURL(safeReviewUrl, {
      width: 160,
      margin: 1,
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setReviewQrDataUrl(url);
      })
      .catch(() => {
        if (active) setReviewQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [safeReviewUrl]);

  function handleModalClose() {
    setPreviewOpen(false);
    onClose();
  }

  function handleSafePrint() {
    if (!receipt) return;
    printHtmlSafely(
      buildReceiptPrintHtml({
        libraryName: receipt.libraryName,
        libraryArea: receipt.libraryArea,
        receiptNo: receipt.receiptNo,
        studentName: receipt.studentName,
        seatShiftLabel: receipt.seatShiftLabel,
        amount: receipt.amount,
        totalFee: receipt.totalFee,
        paidTotal: receipt.paidTotal,
        balanceDue: receipt.balanceDue,
        paidDate: formatDateFull(receipt.paidDate),
        periodLabel: receipt.periodLabel,
        method: receipt.method,
        isPartial: receipt.isPartial,
        discountAmount: receipt.discountAmount,
        utrRef: receipt.utrRef,
        note: receipt.note,
        collectedByName: receipt.collectedByName,
        googleReviewUrl: safeReviewUrl ?? undefined,
        googleReviewQrDataUrl: reviewQrDataUrl || undefined,
      })
    );
  }

  return (
    <Modal
      open={receipt !== null}
      onClose={handleModalClose}
      title={
        previewOpen
          ? isHi
            ? "Receipt Print Preview"
            : "Receipt Print Preview"
          : t.fees.receiptTitle
      }
      subtitle={receipt ? `${t.fees.receiptNo}: ${receipt.receiptNo}` : undefined}
      maxWidthClass="max-w-md"
    >
      {receipt && previewOpen ? (
        <div className="space-y-4">
          {/* Full Printable Receipt Preview (matches buildReceiptPrintHtml) */}
          <div className="rounded-2xl border-2 border-[#D6CFC2] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-2 border-b border-dashed border-[#D6CFC2] pb-3.5">
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-[#1C1917]">
                  {receipt.libraryName}
                </p>
                {receipt.libraryArea && (
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    {receipt.libraryArea}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  {t.fees.receiptNo}
                </p>
                <p className="font-mono text-xs font-bold text-[#115E59]">
                  {receipt.receiptNo}
                </p>
              </div>
            </div>

            <div className="my-4 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#134E4A]">
                {t.fees.receiptAmount}
              </p>
              <p className="font-display mt-0.5 text-3xl font-bold text-[#115E59]">
                {formatINR(receipt.amount)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#134E4A]">
                {receipt.method}
                {receipt.isPartial ? ` · ${t.fees.receiptPartialBadge}` : ""}
              </p>
            </div>

            <dl className="divide-y divide-[#ECE7DF] text-[13px]">
              <div className="flex items-start justify-between gap-3 py-1.5">
                <dt className="text-[#57534E]">{t.fees.receiptStudent}</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {receipt.studentName}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3 py-1.5">
                <dt className="text-[#57534E]">{t.fees.receiptSeatShift}</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {receipt.seatShiftLabel}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3 py-1.5">
                <dt className="text-[#57534E]">{t.fees.receiptPeriod}</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {receipt.periodLabel}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3 py-1.5">
                <dt className="text-[#57534E]">{t.fees.receiptPaidDate}</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {formatDateFull(receipt.paidDate)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3 py-1.5">
                <dt className="text-[#57534E]">{t.fees.receiptMethod}</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {receipt.method}
                </dd>
              </div>
              {typeof receipt.totalFee === "number" && (
                <div className="flex items-start justify-between gap-3 py-1.5">
                  <dt className="text-[#57534E]">
                    {isHi ? "Kul fee" : "Total fee"}
                  </dt>
                  <dd className="text-right font-semibold text-[#1C1917]">
                    {formatINR(receipt.totalFee)}
                  </dd>
                </div>
              )}
              {typeof receipt.paidTotal === "number" && (
                <div className="flex items-start justify-between gap-3 py-1.5">
                  <dt className="text-[#57534E]">
                    {isHi ? "Paid (ab tak)" : "Total paid"}
                  </dt>
                  <dd className="text-right font-semibold text-[#065F46]">
                    {formatINR(receipt.paidTotal)}
                  </dd>
                </div>
              )}
              {typeof receipt.balanceDue === "number" && (
                <div className="flex items-start justify-between gap-3 py-1.5">
                  <dt className="text-[#57534E]">
                    {isHi ? "Bacha balance" : "Balance due"}
                  </dt>
                  <dd
                    className={`text-right font-bold ${
                      receipt.balanceDue > 0
                        ? "text-[#881337]"
                        : "text-[#065F46]"
                    }`}
                  >
                    {formatINR(receipt.balanceDue)}
                  </dd>
                </div>
              )}
              {typeof receipt.discountAmount === "number" &&
                receipt.discountAmount > 0 && (
                  <div className="flex items-start justify-between gap-3 py-1.5">
                    <dt className="text-[#57534E]">{t.fees.receiptDiscount}</dt>
                    <dd className="text-right font-semibold text-[#065F46]">
                      -{formatINR(receipt.discountAmount)}
                    </dd>
                  </div>
                )}
              {receipt.utrRef && (
                <div className="flex items-start justify-between gap-3 py-1.5">
                  <dt className="text-[#57534E]">{t.fees.receiptUtr}</dt>
                  <dd className="break-all text-right font-mono font-semibold text-[#1C1917]">
                    {receipt.utrRef}
                  </dd>
                </div>
              )}
              {receipt.note && (
                <div className="flex items-start justify-between gap-3 py-1.5">
                  <dt className="text-[#57534E]">{t.fees.receiptNote}</dt>
                  <dd className="text-right font-semibold text-[#1C1917]">
                    {receipt.note}
                  </dd>
                </div>
              )}
              {receipt.collectedByName && (
                <div className="flex items-start justify-between gap-3 py-1.5">
                  <dt className="text-[#57534E]">{t.staff.receivedBy}</dt>
                  <dd className="text-right font-semibold text-[#1C1917]">
                    {receipt.collectedByName}
                  </dd>
                </div>
              )}
            </dl>

            {safeReviewUrl && (
              <div className="mt-4 flex items-center justify-center gap-3 border-t border-dashed border-[#D6CFC2] pt-3">
                {reviewQrDataUrl && (
                  <img
                    src={reviewQrDataUrl}
                    alt="Google Review QR"
                    className="h-14 w-14 shrink-0 rounded-lg border border-[#E7E2D9] bg-white p-1"
                  />
                )}
                <div className="min-w-0 text-left text-[11px] text-[#57534E]">
                  <p className="flex items-center gap-1 font-semibold text-[#115E59]">
                    <IconStar className="h-3 w-3 text-amber-500" />
                    {isHi ? "Google par review dein" : "Leave a Google review"}
                  </p>
                  <p className="mt-0.5 break-all text-[10px] text-[#78716C]">
                    {safeReviewUrl}
                  </p>
                </div>
              </div>
            )}

            <p className="mt-4 text-center text-[11px] text-[#78716C]">
              Powered by SeatSetu · Thank you!
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
            >
              {isHi ? "Band karein" : "Close"}
            </button>
            <button
              type="button"
              onClick={handleSafePrint}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <IconPrinter className="h-4 w-4" />
              {isHi ? "Print karein" : "Print"}
            </button>
          </div>
        </div>
      ) : receipt ? (
        <div className="space-y-4">
          {/* Receipt Card */}
          <div className="rounded-2xl border border-[#D6CFC2] bg-[#FAF7F2] p-5">
            <div className="flex items-start justify-between gap-2 border-b border-dashed border-[#D6CFC2] pb-3">
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold text-[#1C1917]">
                  {receipt.libraryName}
                </p>
                {receipt.libraryArea && (
                  <p className="text-xs text-[#57534E]">{receipt.libraryArea}</p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  {t.fees.receiptNo}
                </p>
                <p className="font-mono text-xs font-bold text-[#115E59]">
                  {receipt.receiptNo}
                </p>
              </div>
            </div>

            <div className="my-4 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#134E4A]">
                {t.fees.receiptAmount}
              </p>
              <p className="font-display mt-0.5 text-3xl font-semibold text-[#115E59]">
                {formatINR(receipt.amount)}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#134E4A]">
                  {receipt.method}
                </span>
                {receipt.isPartial && (
                  <span className="rounded-full bg-[#FEF6E4] px-2 py-0.5 text-[10px] font-semibold text-[#92400E] ring-1 ring-[#F3DFB6]">
                    {t.fees.receiptPartialBadge}
                  </span>
                )}
              </div>
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#57534E]">{t.fees.receiptStudent}</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {receipt.studentName}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#57534E]">{t.fees.receiptSeatShift}</dt>
                <dd className="text-right font-medium text-[#1C1917]">
                  {receipt.seatShiftLabel}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#57534E]">{t.fees.receiptPeriod}</dt>
                <dd className="text-right font-medium text-[#1C1917]">
                  {receipt.periodLabel}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#57534E]">{t.fees.receiptPaidDate}</dt>
                <dd className="text-right font-medium text-[#1C1917]">
                  {formatDateFull(receipt.paidDate)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#57534E]">{t.fees.receiptMethod}</dt>
                <dd className="text-right font-medium text-[#1C1917]">
                  {receipt.method}
                </dd>
              </div>
              {(typeof receipt.totalFee === "number" ||
                typeof receipt.paidTotal === "number" ||
                typeof receipt.balanceDue === "number") && (
                <div className="space-y-1.5 rounded-xl border border-[#E7E2D9] bg-white p-2.5">
                  {typeof receipt.totalFee === "number" && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#57534E]">
                        {isHi ? "Kul fee" : "Total fee"}
                      </dt>
                      <dd className="font-semibold text-[#1C1917]">
                        {formatINR(receipt.totalFee)}
                      </dd>
                    </div>
                  )}
                  {typeof receipt.paidTotal === "number" && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#57534E]">
                        {isHi ? "Paid (ab tak)" : "Total paid"}
                      </dt>
                      <dd className="font-semibold text-[#065F46]">
                        {formatINR(receipt.paidTotal)}
                      </dd>
                    </div>
                  )}
                  {typeof receipt.balanceDue === "number" && (
                    <div className="flex items-center justify-between gap-3 border-t border-dashed border-[#E7E2D9] pt-1.5">
                      <dt className="font-semibold text-[#44403C]">
                        {isHi ? "Bacha balance" : "Balance due"}
                      </dt>
                      <dd
                        className={`font-bold ${
                          receipt.balanceDue > 0
                            ? "text-[#881337]"
                            : "text-[#065F46]"
                        }`}
                      >
                        {formatINR(receipt.balanceDue)}
                      </dd>
                    </div>
                  )}
                </div>
              )}
              {typeof receipt.discountAmount === "number" &&
                receipt.discountAmount > 0 && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[#57534E]">{t.fees.receiptDiscount}</dt>
                    <dd className="text-right font-medium text-[#065F46]">
                      -{formatINR(receipt.discountAmount)}
                    </dd>
                  </div>
                )}
              {receipt.utrRef && (
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#57534E]">{t.fees.receiptUtr}</dt>
                  <dd className="break-all text-right font-mono font-medium text-[#1C1917]">
                    {receipt.utrRef}
                  </dd>
                </div>
              )}
              {receipt.note && (
                <div className="border-t border-dashed border-[#D6CFC2] pt-2">
                  <dt className="text-[11px] font-medium text-[#57534E]">
                    {t.fees.receiptNote}
                  </dt>
                  <dd className="mt-0.5 text-[#1C1917]">{receipt.note}</dd>
                </div>
              )}
              {receipt.collectedByName && (
                <div className="flex items-start justify-between gap-3 border-t border-dashed border-[#D6CFC2] pt-2">
                  <dt className="text-[#57534E]">{t.staff.receivedBy}</dt>
                  <dd className="text-right font-medium text-[#1C1917]">
                    {receipt.collectedByName}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Optional Google Review Link */}
          {safeReviewUrl && (
            <div className="text-center">
              <a
                href={safeReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-900"
              >
                <IconStar className="h-3 w-3 text-amber-500" />
                {isHi ? "Google par review dein" : "Leave a Google review"}
              </a>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
            >
              <IconPrinter className="h-4 w-4" />
              {t.fees.receiptPrint}
            </button>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                <IconWhatsApp className="h-4 w-4" />
                {t.fees.receiptWhatsApp}
              </a>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
