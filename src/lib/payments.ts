import { addMonths, formatDateShort, formatINR } from "./date";
import {
  cleanPhoneForWhatsApp,
  formatStudentSeatLabel,
  getShiftLabel,
} from "./seat-utils";
import { Language, LibrarySettings, PaymentRecord, Student } from "./types";

export interface StudentBalanceSummary {
  monthlyFee: number;
  paidTowardsDue: number;
  discountAmount: number;
  discountReason?: string;
  balanceDue: number;
  hasPartialOrDiscount: boolean;
}

/**
 * Computes the remaining balance for a student's current billing cycle.
 */
export function getStudentBalanceSummary(
  student: Pick<
    Student,
    "monthlyFee" | "paidTowardsDue" | "discountAmount" | "discountReason"
  >
): StudentBalanceSummary {
  const monthlyFee = Math.max(0, Math.round(student.monthlyFee || 0));
  const paidTowardsDue = Math.max(0, Math.round(student.paidTowardsDue || 0));
  const discountAmount = Math.max(0, Math.round(student.discountAmount || 0));
  const balanceDue = Math.max(0, monthlyFee - paidTowardsDue - discountAmount);
  return {
    monthlyFee,
    paidTowardsDue,
    discountAmount,
    discountReason: student.discountReason?.trim() || undefined,
    balanceDue,
    hasPartialOrDiscount: paidTowardsDue > 0 || discountAmount > 0,
  };
}

export interface PaymentCycleResult {
  nextDueDate: string;
  nextPaidTowardsDue: number;
  nextDiscountAmount: number;
  nextDiscountReason: string | undefined;
  isPartial: boolean;
  dueDateSnapshot: string;
}

/**
 * Computes how a payment affects a student's due date & balance.
 * - Full payment (amount >= remaining balance): advances dueDate by 1 month and resets cycle counters.
 * - Part payment (amount < remaining balance): keeps dueDate unchanged and increments paidTowardsDue.
 */
export function computePaymentCycleUpdate(
  student: Pick<
    Student,
    | "feeDueDate"
    | "monthlyFee"
    | "paidTowardsDue"
    | "discountAmount"
    | "discountReason"
  >,
  amountPaid: number
): PaymentCycleResult {
  const cleanPaid = Math.max(0, Math.round(amountPaid));
  const summary = getStudentBalanceSummary(student);
  const effectiveDue = summary.balanceDue;

  if (cleanPaid >= effectiveDue) {
    return {
      nextDueDate: addMonths(student.feeDueDate, 1),
      nextPaidTowardsDue: 0,
      nextDiscountAmount: 0,
      nextDiscountReason: undefined,
      isPartial: false,
      dueDateSnapshot: student.feeDueDate,
    };
  }

  return {
    nextDueDate: student.feeDueDate,
    nextPaidTowardsDue: summary.paidTowardsDue + cleanPaid,
    nextDiscountAmount: summary.discountAmount,
    nextDiscountReason: summary.discountReason,
    isPartial: true,
    dueDateSnapshot: student.feeDueDate,
  };
}

/**
 * Generates sequential library-wise receipt numbers for demo/localStorage mode.
 * Format: SS-YYYY-NNN (matches Postgres trigger in 0009_phase12_receipts_claims.sql).
 */
export function generateNextReceiptNo(
  existingPayments: Pick<PaymentRecord, "receiptNo">[],
  paidDateISO?: string
): string {
  const year = (paidDateISO || new Date().toISOString()).slice(0, 4);
  const prefix = `SS-${year}-`;
  let maxSeq = 0;
  for (const p of existingPayments) {
    const rn = p.receiptNo?.trim();
    if (!rn || !rn.startsWith(prefix)) continue;
    const suffix = rn.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const n = Number(suffix);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

/**
 * Builds a manual WhatsApp (wa.me) message with receipt summary + optional student portal link.
 */
export function buildReceiptWhatsAppUrl(params: {
  payment: PaymentRecord;
  studentPhone?: string;
  settings: LibrarySettings;
  portalUrl?: string;
  lang: Language;
}): string {
  const { payment, studentPhone, settings, portalUrl, lang } = params;
  const phone = cleanPhoneForWhatsApp(studentPhone || "");
  const seatLabel = formatStudentSeatLabel(
    settings,
    payment.blockId,
    payment.seatNumber,
    true,
    true
  );
  const shiftLabel = getShiftLabel(settings, payment.shift);
  const receiptNo = payment.receiptNo || payment.id.slice(0, 8).toUpperCase();
  const amount = formatINR(payment.amount);
  const dateText = formatDateShort(payment.paidDate);

  const lines =
    lang === "hinglish"
      ? [
          `*Payment Receipt — ${settings.libraryName}*`,
          `Receipt No: ${receiptNo}`,
          `Student: ${payment.studentName}`,
          `Seat: ${seatLabel} (${shiftLabel})`,
          `Amount Paid: ${amount} (${payment.method})`,
          `Date: ${dateText} · Period: ${payment.monthLabel}`,
          ...(payment.isPartial ? [`Note: Part payment recorded`] : []),
          ...(payment.utrRef ? [`UTR: ${payment.utrRef}`] : []),
          ...(portalUrl ? ["", `Receipt dekhein: ${portalUrl}`] : []),
          "",
          `Dhanyawaad! — ${settings.libraryName}`,
        ]
      : [
          `*Payment Receipt — ${settings.libraryName}*`,
          `Receipt No: ${receiptNo}`,
          `Student: ${payment.studentName}`,
          `Seat: ${seatLabel} (${shiftLabel})`,
          `Amount Paid: ${amount} (${payment.method})`,
          `Date: ${dateText} · Period: ${payment.monthLabel}`,
          ...(payment.isPartial ? [`Note: Part payment recorded`] : []),
          ...(payment.utrRef ? [`UTR: ${payment.utrRef}`] : []),
          ...(portalUrl ? ["", `View receipt: ${portalUrl}`] : []),
          "",
          `Thank you! — ${settings.libraryName}`,
        ];

  const base = phone ? `https://wa.me/${phone}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Formats an ISO timestamp into a compact IST date+time label for claims list.
 */
export function formatClaimTimeIST(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
