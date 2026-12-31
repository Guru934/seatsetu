import { addMonths, formatDateShort, formatINR } from "./date";
import {
  cleanPhoneForWhatsApp,
  formatStudentSeatLabel,
  getShiftLabel,
} from "./seat-utils";
import {
  Language,
  LibrarySettings,
  PaymentClaim,
  PaymentClaimStatus,
  PaymentRecord,
  Student,
} from "./types";

export const CLAIM_EXPIRY_DAYS = 7;
export const CLAIM_EXPIRY_MS = CLAIM_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
export const CLAIM_DISABLE_REJECT_THRESHOLD = 2;

/**
 * Normalizes a UTR / transaction reference for duplicate checks.
 */
export function normalizeUtr(utr?: string | null): string {
  return (utr ?? "").trim().replace(/\s+/g, "").toUpperCase();
}

/**
 * Validates that a UTR / reference number is non-empty and reasonable length (6-64 chars).
 */
export function isValidUtr(utr?: string | null): boolean {
  const clean = normalizeUtr(utr);
  if (clean.length < 6 || clean.length > 64) return false;
  return /^[A-Z0-9._\-/]+$/.test(clean);
}

/**
 * Returns the ISO expiry timestamp for a payment claim (explicit expiresAt or createdAt + 7 days).
 */
export function getClaimExpiryISO(
  claim: Pick<PaymentClaim, "createdAt" | "expiresAt">
): string {
  if (claim.expiresAt) return claim.expiresAt;
  const created = new Date(claim.createdAt).getTime();
  if (Number.isNaN(created)) return new Date(Date.now() + CLAIM_EXPIRY_MS).toISOString();
  return new Date(created + CLAIM_EXPIRY_MS).toISOString();
}

/**
 * Returns true if a pending claim is past its 7-day expiry window.
 */
export function isClaimExpired(
  claim: Pick<PaymentClaim, "status" | "createdAt" | "expiresAt">,
  nowMs = Date.now()
): boolean {
  if (claim.status === "expired") return true;
  if (claim.status !== "pending") return false;
  const exp = new Date(getClaimExpiryISO(claim)).getTime();
  return !Number.isNaN(exp) && nowMs > exp;
}

/**
 * Resolves effective claim status, treating overdue pending claims as 'expired'.
 */
export function getEffectiveClaimStatus(
  claim: Pick<PaymentClaim, "status" | "createdAt" | "expiresAt">,
  nowMs = Date.now()
): PaymentClaimStatus {
  if (isClaimExpired(claim, nowMs)) return "expired";
  return claim.status;
}

/**
 * Counts how many claims for a student have been rejected by the owner.
 */
export function getStudentRejectedClaimCount(
  claims: Pick<PaymentClaim, "studentId" | "status">[] | undefined,
  studentId: string
): number {
  if (!claims || claims.length === 0) return 0;
  return claims.filter((c) => c.studentId === studentId && c.status === "rejected")
    .length;
}

/**
 * Checks if a normalized UTR is already used by any pending/approved claim or recorded payment.
 */
export function isDuplicateUtr(
  utr: string,
  claims: Pick<PaymentClaim, "utrRef" | "status" | "createdAt" | "expiresAt">[] | undefined,
  payments: Pick<PaymentRecord, "utrRef">[] | undefined
): boolean {
  const norm = normalizeUtr(utr);
  if (!norm) return false;
  if (
    claims?.some((c) => {
      const eff = getEffectiveClaimStatus(c);
      return (
        (eff === "pending" || eff === "approved") &&
        normalizeUtr(c.utrRef) === norm
      );
    })
  ) {
    return true;
  }
  if (payments?.some((p) => normalizeUtr(p.utrRef) === norm)) {
    return true;
  }
  return false;
}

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
 * - Full payment (amount >= remaining balance):
 *   - For a brand-new student with NO prior full payments whose `feeDueDate`
 *     is already in the future after `paidDate` (e.g. form defaulted dueDate
 *     to joinDate + 1 month on admission before collecting the first fee),
 *     keeps `nextDueDate = student.feeDueDate` so a single month's payment
 *     does not double-advance by 2 months.
 *   - Otherwise advances `feeDueDate` by 1 calendar month.
 *   - `dueDateSnapshot` matches `nextDueDate` for full payments so receipt,
 *     student list, and portal always display the same due date.
 * - Part payment (amount < remaining balance): keeps dueDate unchanged and
 *   increments paidTowardsDue.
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
  amountPaid: number,
  opts?: {
    paidDate?: string;
    hasPriorPayments?: boolean;
  }
): PaymentCycleResult {
  const cleanPaid = Math.max(0, Math.round(amountPaid));
  const summary = getStudentBalanceSummary(student);
  const effectiveDue = summary.balanceDue;

  if (cleanPaid >= effectiveDue) {
    const isInitialUnpaidFutureCycle =
      opts?.hasPriorPayments === false &&
      Boolean(opts?.paidDate) &&
      student.feeDueDate > (opts?.paidDate as string);

    const nextDueDate = isInitialUnpaidFutureCycle
      ? student.feeDueDate
      : addMonths(student.feeDueDate, 1);

    return {
      nextDueDate,
      nextPaidTowardsDue: 0,
      nextDiscountAmount: 0,
      nextDiscountReason: undefined,
      isPartial: false,
      dueDateSnapshot: nextDueDate,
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
