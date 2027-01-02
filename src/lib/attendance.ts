import { addDays, daysUntil, formatDateShort } from "./date";
import { DEMO_JOIN_CODE } from "./join-utils";
import { formatStudentSeatLabel } from "./seat-utils";
import {
  AttendanceRecord,
  Language,
  LibrarySettings,
  Student,
} from "./types";

/**
 * Returns YYYY-MM-DD in Asia/Kolkata (IST) timezone.
 * Used for consistent attendance day grouping.
 */
export function getISTDateISO(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

/**
 * Returns current minutes since midnight (0..1439) in IST.
 */
export function getISTMinutesOfDay(date: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return ((h % 24) * 60 + m) % 1440;
}

function parseHHMM(value?: string | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return (h % 24) * 60 + (m % 60);
}

/**
 * Soft, practical shift-window check (NO GPS/location required).
 * Allows a generous 90-minute grace window before shift start and after shift end.
 * If the scan is far outside the shift, marks it for owner review instead of blocking hard.
 */
export function evaluateShiftTimingFlag(
  shiftStart?: string | null,
  shiftEnd?: string | null,
  now: Date = new Date(),
  graceMinutes: number = 90
): { flagged: boolean; flagReason: string | null } {
  if (!shiftStart || !shiftEnd) {
    return { flagged: false, flagReason: null };
  }
  const start = parseHHMM(shiftStart);
  const end = parseHHMM(shiftEnd);
  if (start === null || end === null) {
    return { flagged: false, flagReason: null };
  }
  const current = getISTMinutesOfDay(now);
  const windowStart = start - graceMinutes;
  const windowEnd = end + graceMinutes;

  // Normal daytime shift
  if (end >= start) {
    if (current < windowStart || current > windowEnd) {
      return {
        flagged: true,
        flagReason: `Outside shift (${shiftStart.slice(0, 5)}–${shiftEnd.slice(0, 5)})`,
      };
    }
    return { flagged: false, flagReason: null };
  }

  // Overnight shift wrap
  const inWindow = current >= windowStart || current <= windowEnd;
  if (!inWindow) {
    return {
      flagged: true,
      flagReason: `Outside shift (${shiftStart.slice(0, 5)}–${shiftEnd.slice(0, 5)})`,
    };
  }
  return { flagged: false, flagReason: null };
}

export function getDemoStaticAttendanceCode(
  joinCode: string = DEMO_JOIN_CODE
): string {
  const raw = `seatsetu-static-demo:${joinCode}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `st${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function generateDemoAttendanceCode(): string {
  const rand = Math.random().toString(16).slice(2, 10);
  return `st${rand}`;
}

export function getPortalUrl(token: string, origin?: string): string {
  const base =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/me/${encodeURIComponent(token)}`;
}

/**
 * Parses a scanned attendance QR code string (full URL or relative path)
 * into { joinCode, attendanceCode }. Returns null if not a SeatSetu attendance QR.
 */
export function parseAttendanceQrValue(
  raw: string
): { joinCode: string; attendanceCode: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://seatsetu.vercel.app";
    const parsed = new URL(trimmed, base);
    const match = parsed.pathname.match(/^\/attend\/([^/]+)\/?$/i);
    if (!match) return null;
    const joinCode = decodeURIComponent(match[1]).trim();
    const attendanceCode = (parsed.searchParams.get("c") || "").trim();
    if (!joinCode || !attendanceCode) return null;
    return { joinCode, attendanceCode };
  } catch {
    return null;
  }
}

export function getAttendUrl(
  joinCode: string,
  staticCode: string,
  origin?: string
): string {
  const safeJoin = (joinCode || "").trim();
  const safeStatic = (staticCode || "").trim();
  if (!safeJoin || !safeStatic) return "";
  const base =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/attend/${encodeURIComponent(safeJoin)}?c=${encodeURIComponent(safeStatic)}`;
}

export const SHIFT_AUTO_CHECKOUT_GRACE_MINUTES = 30;

export interface ShiftTimingWindow {
  startTime?: string | null;
  endTime?: string | null;
}

/**
 * Resolves the effective check-out timestamp for an attendance record without
 * mutating the database. Open sessions auto check out at shift end + 30 min (IST).
 * Manual/QR check-outs are never modified.
 */
export function resolveEffectiveCheckOut(
  record: Pick<AttendanceRecord, "attendanceDate" | "checkIn" | "checkOut">,
  shift?: ShiftTimingWindow | null,
  now: Date = new Date(),
  graceMinutes: number = SHIFT_AUTO_CHECKOUT_GRACE_MINUTES
): { checkOut: string | null; isAutoCheckedOut: boolean } {
  if (record.checkOut) {
    return { checkOut: record.checkOut, isAutoCheckedOut: false };
  }
  const endMins = parseHHMM(shift?.endTime);
  if (endMins === null || !/^\d{4}-\d{2}-\d{2}$/.test(record.attendanceDate)) {
    return { checkOut: null, isAutoCheckedOut: false };
  }
  const startMins = parseHHMM(shift?.startTime);
  const endDateISO =
    startMins !== null && endMins < startMins
      ? addDays(record.attendanceDate, 1)
      : record.attendanceDate;
  const hh = String(Math.floor(endMins / 60)).padStart(2, "0");
  const mm = String(endMins % 60).padStart(2, "0");
  const shiftEndMs = new Date(`${endDateISO}T${hh}:${mm}:00+05:30`).getTime();
  if (!Number.isFinite(shiftEndMs)) {
    return { checkOut: null, isAutoCheckedOut: false };
  }
  const autoCheckoutMs = shiftEndMs + graceMinutes * 60_000;
  const checkInMs = new Date(record.checkIn).getTime();
  if (!Number.isFinite(checkInMs) || checkInMs >= autoCheckoutMs) {
    return { checkOut: null, isAutoCheckedOut: false };
  }
  if (now.getTime() >= autoCheckoutMs) {
    return {
      checkOut: new Date(autoCheckoutMs).toISOString(),
      isAutoCheckedOut: true,
    };
  }
  return { checkOut: null, isAutoCheckedOut: false };
}

export function computeSessionMinutes(
  record: Pick<AttendanceRecord, "checkIn" | "checkOut"> &
    Partial<Pick<AttendanceRecord, "attendanceDate">>,
  now: Date = new Date(),
  shift?: ShiftTimingWindow | null
): number {
  const start = new Date(record.checkIn).getTime();
  const effectiveCheckOut = record.attendanceDate
    ? resolveEffectiveCheckOut(
        {
          attendanceDate: record.attendanceDate,
          checkIn: record.checkIn,
          checkOut: record.checkOut,
        },
        shift,
        now
      ).checkOut
    : record.checkOut;
  const end = effectiveCheckOut ? new Date(effectiveCheckOut).getTime() : now.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  // Cap runaway open sessions at 18 hours so stats stay realistic
  const rawMins = Math.round((end - start) / 60000);
  return Math.min(rawMins, 18 * 60);
}

export function formatStudyDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatTimeIST(iso: string): string {
  const dt = new Date(iso);
  if (!Number.isFinite(dt.getTime())) return "—";
  return dt.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export interface StudentStudyStats {
  todayMinutes: number;
  weekMinutes: number;
  monthMinutes: number;
  streakDays: number;
  attendedToday: boolean;
  isInsideNow: boolean;
  activeSession: AttendanceRecord | null;
  totalSessionsWeek: number;
}

/**
 * Computes today/week/month study hours, active session, and consecutive day streak.
 * A streak counts consecutive calendar days ending today (or yesterday if not checked in yet today).
 */
export function computeStudentStudyStats(
  studentId: string,
  records: AttendanceRecord[],
  now: Date = new Date(),
  shift?: ShiftTimingWindow | null
): StudentStudyStats {
  const today = getISTDateISO(now);
  const weekStart = addDays(today, -6);
  const monthStart = `${today.slice(0, 7)}-01`;

  const mine = records.filter((r) => r.studentId === studentId);
  const attendedDays = new Set<string>();

  let todayMinutes = 0;
  let weekMinutes = 0;
  let monthMinutes = 0;
  let totalSessionsWeek = 0;
  let activeSession: AttendanceRecord | null = null;

  for (const r of mine) {
    const d = r.attendanceDate;
    attendedDays.add(d);
    const resolved = resolveEffectiveCheckOut(r, shift, now);
    const mins = computeSessionMinutes(r, now, shift);

    if (d === today) {
      todayMinutes += mins;
      if (!resolved.checkOut) {
        if (
          !activeSession ||
          new Date(r.checkIn).getTime() > new Date(activeSession.checkIn).getTime()
        ) {
          activeSession = r;
        }
      }
    }
    if (d >= weekStart && d <= today) {
      weekMinutes += mins;
      totalSessionsWeek += 1;
    }
    if (d >= monthStart && d <= today) {
      monthMinutes += mins;
    }
  }

  // Consecutive streak (ends today if attended today, else checks from yesterday)
  let streakDays = 0;
  let cursor = attendedDays.has(today) ? today : addDays(today, -1);
  let guard = 0;
  while (attendedDays.has(cursor) && guard < 365) {
    streakDays += 1;
    cursor = addDays(cursor, -1);
    guard += 1;
  }

  return {
    todayMinutes,
    weekMinutes,
    monthMinutes,
    streakDays,
    attendedToday: attendedDays.has(today),
    isInsideNow: Boolean(activeSession),
    activeSession,
    totalSessionsWeek,
  };
}

export function generatePortalToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
}

export function buildWeeklyReportWhatsAppUrl(
  student: Student,
  stats: StudentStudyStats,
  settings: LibrarySettings,
  lang: Language = "en"
): string {
  const cleanPhone = student.phone.replace(/\D/g, "").slice(-10);
  const phoneWithCC = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const seatLabel = formatStudentSeatLabel(
    settings,
    student.blockId,
    student.seatNumber,
    true,
    true
  );
  const weekHours = formatStudyDuration(stats.weekMinutes);
  const dueDays = daysUntil(student.feeDueDate);
  const dueSoonText =
    dueDays < 0
      ? lang === "hinglish"
        ? `\nFee Reminder: Rs.${student.monthlyFee} overdue hai (${formatDateShort(student.feeDueDate)}).`
        : `\nFee Reminder: Rs.${student.monthlyFee} is overdue (${formatDateShort(student.feeDueDate)}).`
      : dueDays <= 7
      ? lang === "hinglish"
        ? `\nFee Reminder: Rs.${student.monthlyFee} due date ${formatDateShort(student.feeDueDate)} hai.`
        : `\nFee Reminder: Rs.${student.monthlyFee} due on ${formatDateShort(student.feeDueDate)}.`
      : "";

  const portalNote = student.portalToken
    ? `\nPortal: ${getPortalUrl(student.portalToken)}`
    : "";

  const msg =
    lang === "hinglish"
      ? `Namaste ${student.name} ji! Ye aapki is hafte ki study report hai (${settings.libraryName}):\nSeat: ${seatLabel}\nStudy time (7 din): ${weekHours}\nCurrent streak: ${stats.streakDays} ${stats.streakDays === 1 ? "din" : "din"}${dueSoonText}${portalNote}\nKeep studying consistently!`
      : `Hi ${student.name}! Here is your weekly study report from ${settings.libraryName}:\nSeat: ${seatLabel}\nStudy time (7 days): ${weekHours}\nCurrent streak: ${stats.streakDays} ${stats.streakDays === 1 ? "day" : "days"}${dueSoonText}${portalNote}\nKeep up the great work!`;

  return `https://wa.me/${phoneWithCC}?text=${encodeURIComponent(msg)}`;
}

export function buildPortalLinkWhatsAppUrl(
  student: Student,
  portalUrl: string,
  settings: LibrarySettings,
  lang: Language = "en"
): string {
  const cleanPhone = student.phone.replace(/\D/g, "").slice(-10);
  const phoneWithCC = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const msg =
    lang === "hinglish"
      ? `Namaste ${student.name} ji! Ye aapka personal SeatSetu link hai (${settings.libraryName}). Yahan se apni seat, fee due date, receipt aur study hours dekh sakte hain:\n${portalUrl}`
      : `Hi ${student.name}! Here is your personal SeatSetu student portal link for ${settings.libraryName}. View your seat, fee due date, receipts, and study hours anytime:\n${portalUrl}`;

  return `https://wa.me/${phoneWithCC}?text=${encodeURIComponent(msg)}`;
}

export const WEEKDAY_NAMES = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  hinglish: ["Ravivar (Sun)", "Somvar (Mon)", "Mangalvar (Tue)", "Budhvar (Wed)", "Guruvar (Thu)", "Shukravar (Fri)", "Shanivar (Sat)"],
} as const;

export const ATTEND_DEDUPE_WINDOW_MS = 60 * 1000;

export interface RememberedAttendDevice {
  phone: string;
  name: string;
  portalToken?: string | null;
  savedAt: string;
}

export function getAttendDeviceStorageKey(joinCode: string): string {
  return `seatsetu_attend_device_${(joinCode || "").trim().toLowerCase()}`;
}

export function loadRememberedAttendDevice(
  joinCode: string
): RememberedAttendDevice | null {
  if (typeof window === "undefined") return null;
  const key = getAttendDeviceStorageKey(joinCode);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedAttendDevice>;
    const cleanPhone = (parsed.phone || "").replace(/\D/g, "").slice(-10);
    if (cleanPhone.length !== 10 || !parsed.name) return null;
    return {
      phone: cleanPhone,
      name: String(parsed.name).trim(),
      portalToken: parsed.portalToken ?? null,
      savedAt: parsed.savedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveRememberedAttendDevice(
  joinCode: string,
  device: { phone: string; name: string; portalToken?: string | null }
): void {
  if (typeof window === "undefined") return;
  const cleanPhone = (device.phone || "").replace(/\D/g, "").slice(-10);
  if (cleanPhone.length !== 10 || !device.name.trim()) return;
  const key = getAttendDeviceStorageKey(joinCode);
  try {
    const payload: RememberedAttendDevice = {
      phone: cleanPhone,
      name: device.name.trim(),
      portalToken: device.portalToken ?? null,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearRememberedAttendDevice(joinCode: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getAttendDeviceStorageKey(joinCode));
  } catch {
    // ignore storage errors
  }
}

export function getFirstName(fullName: string): string {
  const trimmed = (fullName || "").trim();
  if (!trimmed) return "";
  return trimmed.split(/\s+/)[0];
}
