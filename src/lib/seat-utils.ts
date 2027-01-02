import { daysUntil, formatDateShort, formatINR } from "./date";
import { findRowForSeat, getBlockOrderedSeatNumbers } from "./layout";
import {
  Block,
  LibrarySettings,
  SeatStatus,
  Shift,
  SHIFT_LABELS,
  ShiftConfig,
  Student,
  WaitingEntry,
} from "./types";

export function makeSeatId(blockId: string, seatNumber: number): string {
  return `${blockId}:${seatNumber}`;
}

export function parseSeatId(seatId: string): { blockId: string; seatNumber: number } | null {
  const idx = seatId.lastIndexOf(":");
  if (idx <= 0) return null;
  const blockId = seatId.slice(0, idx);
  const seatNumber = Number(seatId.slice(idx + 1));
  if (!blockId || !Number.isInteger(seatNumber)) return null;
  return { blockId, seatNumber };
}

export function shiftsConflict(a: Shift, b: Shift): boolean {
  if (a === "full_day" || b === "full_day") return true;
  return a === b;
}

export function getFeeStatus(
  dueDate: string
): Exclude<SeatStatus, "free" | "disabled"> {
  const diff = daysUntil(dueDate);
  if (diff < 0) return "expired";
  if (diff <= 3) return "expiring";
  return "occupied";
}

export function getBlockSeatNumbers(block: Block): number[] {
  return getBlockOrderedSeatNumbers(block);
}

export function getSeatDisplayLabel(block: Block, seatNumber: number): string {
  return `${block.seatPrefix}${seatNumber}`;
}

export function formatStudentSeatLabel(
  settings: LibrarySettings,
  blockId: string,
  seatNumber: number,
  includeBlockWhenMultiple = true,
  includeRowContext = false
): string {
  const block = settings.blocks.find((b) => b.id === blockId);
  if (!block) return `#${seatNumber}`;
  const label = getSeatDisplayLabel(block, seatNumber);
  const parts: string[] = [];
  if (includeBlockWhenMultiple && settings.blocks.length > 1) {
    parts.push(block.name);
  }
  parts.push(label);
  if (includeRowContext) {
    const row = findRowForSeat(block, seatNumber);
    if (row) parts.push(row.name);
  }
  return parts.join(" · ");
}

/**
 * Formats library location without duplicating the city name if the area
 * already includes or ends with it (e.g. "Test Area, Patna" + "Patna").
 */
export function formatLocation(
  area?: string | null,
  city?: string | null
): string {
  const cleanArea = (area ?? "").trim().replace(/,\s*$/, "");
  const cleanCity = (city ?? "").trim();
  if (!cleanArea) return cleanCity;
  if (!cleanCity) return cleanArea;
  const lowerArea = cleanArea.toLowerCase();
  const lowerCity = cleanCity.toLowerCase();
  if (
    lowerArea === lowerCity ||
    lowerArea.endsWith(`, ${lowerCity}`) ||
    lowerArea.endsWith(`,${lowerCity}`)
  ) {
    return cleanArea;
  }
  return `${cleanArea}, ${cleanCity}`;
}

export function getTotalSeats(settings: LibrarySettings): number {
  return settings.blocks.reduce(
    (sum, b) => sum + getBlockSeatNumbers(b).length,
    0
  );
}

export function getDisabledSeatsCount(settings: LibrarySettings): number {
  return settings.blocks.reduce((sum, b) => {
    const validNums = new Set(getBlockSeatNumbers(b));
    return sum + b.disabledSeats.filter((n) => validNums.has(n)).length;
  }, 0);
}

export function getEnabledSeatsCount(settings: LibrarySettings): number {
  return Math.max(0, getTotalSeats(settings) - getDisabledSeatsCount(settings));
}

export function isSeatDisabled(block: Block, seatNumber: number): boolean {
  return block.disabledSeats.includes(seatNumber);
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (!m) return `${h12} ${suffix}`;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function getShiftConfig(
  settings: LibrarySettings,
  shiftId: Shift
): ShiftConfig | undefined {
  return settings.shifts.find((s) => s.id === shiftId);
}

export function getShiftLabel(settings: LibrarySettings, shiftId: Shift): string {
  return getShiftConfig(settings, shiftId)?.name ?? SHIFT_LABELS[shiftId] ?? shiftId;
}

export function getShiftTimeRange(
  settings: LibrarySettings,
  shiftId: Shift
): string {
  const cfg = getShiftConfig(settings, shiftId);
  if (!cfg) return "";
  return `${formatTime12h(cfg.startTime)} – ${formatTime12h(cfg.endTime)}`;
}

export function getShiftDefaultFee(
  settings: LibrarySettings,
  shiftId: Shift
): number {
  const cfg = getShiftConfig(settings, shiftId);
  if (cfg) return cfg.defaultFee;
  return shiftId === "full_day" ? 1000 : 600;
}

export interface SeatSlotInfo {
  blockId: string;
  blockName: string;
  seatId: string;
  seatNumber: number;
  displayLabel: string;
  status: SeatStatus;
  isDisabled: boolean;
  occupant: Student | null;
  allOccupants: Student[];
  isAvailableForShift: boolean;
}

export function getSeatSlotInfo(
  block: Block,
  seatNumber: number,
  selectedShift: Shift,
  students: Student[]
): SeatSlotInfo {
  const seatId = makeSeatId(block.id, seatNumber);
  const displayLabel = getSeatDisplayLabel(block, seatNumber);
  const disabled = isSeatDisabled(block, seatNumber);
  const allOccupants = students.filter(
    (s) => s.blockId === block.id && s.seatNumber === seatNumber
  );

  if (disabled) {
    return {
      blockId: block.id,
      blockName: block.name,
      seatId,
      seatNumber,
      displayLabel,
      status: "disabled",
      isDisabled: true,
      occupant: null,
      allOccupants,
      isAvailableForShift: false,
    };
  }

  const exact = allOccupants.find((s) => s.shift === selectedShift);
  const fullDay = allOccupants.find((s) => s.shift === "full_day");
  const conflict = allOccupants.find((s) => shiftsConflict(s.shift, selectedShift));

  if (selectedShift === "full_day") {
    if (allOccupants.length === 0) {
      return {
        blockId: block.id,
        blockName: block.name,
        seatId,
        seatNumber,
        displayLabel,
        status: "free",
        isDisabled: false,
        occupant: null,
        allOccupants,
        isAvailableForShift: true,
      };
    }
    const statusPriority: Record<Exclude<SeatStatus, "free" | "disabled">, number> = {
      expired: 3,
      expiring: 2,
      occupied: 1,
    };
    const primary = [...allOccupants].sort(
      (a, b) =>
        statusPriority[getFeeStatus(b.feeDueDate)] -
        statusPriority[getFeeStatus(a.feeDueDate)]
    )[0];
    return {
      blockId: block.id,
      blockName: block.name,
      seatId,
      seatNumber,
      displayLabel,
      status: getFeeStatus(primary.feeDueDate),
      isDisabled: false,
      occupant: exact ?? fullDay ?? primary,
      allOccupants,
      isAvailableForShift: false,
    };
  }

  const occupant = exact ?? fullDay ?? conflict ?? null;
  if (!occupant) {
    return {
      blockId: block.id,
      blockName: block.name,
      seatId,
      seatNumber,
      displayLabel,
      status: "free",
      isDisabled: false,
      occupant: null,
      allOccupants,
      isAvailableForShift: true,
    };
  }

  return {
    blockId: block.id,
    blockName: block.name,
    seatId,
    seatNumber,
    displayLabel,
    status: getFeeStatus(occupant.feeDueDate),
    isDisabled: false,
    occupant,
    allOccupants,
    isAvailableForShift: false,
  };
}

export function hasShiftConflict(
  students: Student[],
  blockId: string,
  seatNumber: number,
  shift: Shift,
  excludeStudentId?: string
): Student | undefined {
  return students.find(
    (s) =>
      s.id !== excludeStudentId &&
      s.blockId === blockId &&
      s.seatNumber === seatNumber &&
      shiftsConflict(s.shift, shift)
  );
}

export function getSuggestedWaitingForShift(
  waitingList: WaitingEntry[],
  shift: Shift
): WaitingEntry | null {
  if (waitingList.length === 0) return null;
  const exactMatch = waitingList.find((w) => w.preferredShift === shift);
  if (exactMatch) return exactMatch;
  if (shift === "full_day") return waitingList[0];
  return null;
}

export function cleanPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return digits;
}

export const DEFAULT_WHATSAPP_TEMPLATE =
  "Namaste {name} ji, {library} se reminder hai. Aapki monthly fee {amount} date {dueDate} ko due hai. Kripya samay par payment kar dein taaki seat reserved rahe. UPI ID: {upi} — Dhanyawaad!";

export const WHATSAPP_PLACEHOLDERS = [
  "{name}",
  "{amount}",
  "{library}",
  "{upi}",
  "{dueDate}",
] as const;

function stripRawUpiLinks(text: string): string {
  return text
    .replace(/upi:\/\/pay\?[^\s]*/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function getUpiPayUrl(
  settings: LibrarySettings,
  student: Pick<Student, "name" | "monthlyFee"> & {
    paidTowardsDue?: number;
    discountAmount?: number;
  },
  amountOverride?: number
): string | null {
  const upiId = settings.upiId.trim();
  if (!upiId) return null;
  const computedDue = Math.max(
    0,
    Math.round(
      amountOverride ??
        student.monthlyFee -
          (student.paidTowardsDue || 0) -
          (student.discountAmount || 0)
    )
  );
  if (computedDue <= 0) return null;
  const params = new URLSearchParams({
    pa: upiId,
    pn: settings.libraryName.trim() || "SeatSetu Library",
    am: String(computedDue),
    cu: "INR",
    tn: `Library fee - ${student.name}`,
  });
  return `upi://pay?${params.toString()}`;
}

export function renderWhatsAppMessage(
  student: Student,
  settings: LibrarySettings,
  templateOverride?: string,
  opts?: { portalUrl?: string; lang?: "en" | "hinglish" }
): string {
  const template = (
    templateOverride ??
    settings.whatsappTemplate ??
    ""
  ).trim() || DEFAULT_WHATSAPP_TEMPLATE;

  const upiId = settings.upiId.trim();
  const paid = Math.max(0, Math.round(student.paidTowardsDue || 0));
  const discount = Math.max(0, Math.round(student.discountAmount || 0));
  const balance = Math.max(0, Math.round(student.monthlyFee - paid - discount));
  const amountText = formatINR(balance > 0 ? balance : student.monthlyFee);
  const dueText = formatDateShort(student.feeDueDate);

  const dueDiff = daysUntil(student.feeDueDate);
  let effectiveTemplate = template;
  if (dueDiff < 0) {
    // Fix misleading "due hai" wording for overdue students without turning "overdue" into "overoverdue"
    if (opts?.lang === "en") {
      effectiveTemplate = effectiveTemplate
        .replace(/date \{dueDate\} ko due hai/gi, "was overdue since {dueDate}")
        .replace(/\bis due\b/gi, "is overdue")
        .replace(/\bdue hai\b/gi, "is overdue");
    } else {
      effectiveTemplate = effectiveTemplate
        .replace(/date \{dueDate\} ko due hai/gi, "date {dueDate} se overdue hai")
        .replace(/\bdue hai\b/gi, "overdue hai");
    }
  }

  let message = effectiveTemplate
    .replaceAll("{name}", student.name)
    .replaceAll("{amount}", amountText)
    .replaceAll("{library}", settings.libraryName)
    .replaceAll("{upi}", upiId || "Owner se UPI ID lein")
    .replaceAll("{dueDate}", dueText);

  // Never send raw upi://pay links inside WhatsApp text (not clickable & looks broken).
  message = stripRawUpiLinks(message);

  if (paid > 0 && balance > 0) {
    message = `${message}\n(Paid: ${formatINR(paid)} / Fee: ${formatINR(student.monthlyFee)} · Balance: ${formatINR(balance)})`;
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://seatsetu.vercel.app";
  const resolvedPortalUrl =
    opts?.portalUrl ??
    (student.portalToken
      ? `${origin}/me/${encodeURIComponent(student.portalToken)}`
      : undefined);

  if (resolvedPortalUrl) {
    const portalLine =
      opts?.lang === "en"
        ? `Open your personal page to pay fees (UPI button & receipt): ${resolvedPortalUrl}`
        : `Fees pay karne ke liye apna page kholein (UPI button & receipt): ${resolvedPortalUrl}`;
    if (!message.includes(resolvedPortalUrl)) {
      message = `${message}\n\n${portalLine}`;
    }
  }

  if (upiId && !message.includes(upiId)) {
    message = `${message}\nUPI ID: ${upiId}`;
  }

  return message;
}

export function getWhatsAppReminderUrl(
  student: Student,
  settings: LibrarySettings,
  lang?: "en" | "hinglish"
): string {
  const phone = cleanPhoneForWhatsApp(student.phone);
  const message = renderWhatsAppMessage(student, settings, undefined, { lang });
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/** Direct WhatsApp chat link without any prefilled reminder text. */
export function getWhatsAppChatUrl(phone: string): string {
  return `https://wa.me/${cleanPhoneForWhatsApp(phone)}`;
}

/** Direct phone dialer link. */
export function getPhoneCallUrl(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `tel:+${digits.length === 10 ? `91${digits}` : digits}`;
}

export interface FreeSeatOption {
  blockId: string;
  blockName: string;
  seatNumber: number;
  seatId: string;
  displayLabel: string;
}

export interface FreeSeatsByBlock {
  block: Block;
  seats: FreeSeatOption[];
}

export function getFreeSeatsByBlock(
  settings: LibrarySettings,
  students: Student[],
  shift: Shift,
  excludeStudentId?: string
): FreeSeatsByBlock[] {
  const filteredStudents = excludeStudentId
    ? students.filter((s) => s.id !== excludeStudentId)
    : students;

  return settings.blocks.map((block) => {
    const seats: FreeSeatOption[] = [];
    for (const seatNumber of getBlockSeatNumbers(block)) {
      const slot = getSeatSlotInfo(block, seatNumber, shift, filteredStudents);
      if (slot.isAvailableForShift) {
        seats.push({
          blockId: block.id,
          blockName: block.name,
          seatNumber,
          seatId: slot.seatId,
          displayLabel: slot.displayLabel,
        });
      }
    }
    return { block, seats };
  });
}

export function getAllFreeSeatRefsForShift(
  settings: LibrarySettings,
  students: Student[],
  shift: Shift
): FreeSeatOption[] {
  return getFreeSeatsByBlock(settings, students, shift).flatMap((g) => g.seats);
}

export function getFreeSeatsCount(
  settings: LibrarySettings,
  students: Student[],
  shift: Shift
): number {
  return getAllFreeSeatRefsForShift(settings, students, shift).length;
}

// --- Safety helpers for Settings changes ---

export function getStudentsInBlock(students: Student[], blockId: string): Student[] {
  return students.filter((s) => s.blockId === blockId);
}

export function getStudentsAffectedByBlockResize(
  students: Student[],
  blockId: string,
  newSeatStart: number,
  newSeatCount: number
): Student[] {
  const maxSeat = newSeatStart + newSeatCount - 1;
  return students.filter(
    (s) =>
      s.blockId === blockId &&
      (s.seatNumber < newSeatStart || s.seatNumber > maxSeat)
  );
}

export function getStudentsInShift(students: Student[], shiftId: Shift): Student[] {
  return students.filter((s) => s.shift === shiftId);
}

export function getStudentsOnSeat(
  students: Student[],
  blockId: string,
  seatNumber: number
): Student[] {
  return students.filter(
    (s) => s.blockId === blockId && s.seatNumber === seatNumber
  );
}
