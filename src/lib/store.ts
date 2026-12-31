import { DEMO_JOIN_CODE } from "./join-utils";
import { getDemoStaticAttendanceCode } from "./attendance";
import { resolveMonthlyDueDate } from "./date";
import { createSeedState } from "./seed";
import { AppState, Block, SeatRow, ShiftConfig } from "./types";

const STORAGE_KEY = "seatsetu_demo_state_v3";

function isValidSeatRow(r: unknown): r is SeatRow {
  if (!r || typeof r !== "object") return false;
  const obj = r as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.name === "string" &&
    (obj.layoutType === "double" ||
      obj.layoutType === "single" ||
      obj.layoutType === "cabin") &&
    typeof obj.seatsPerSide === "number" &&
    typeof obj.seatStart === "number"
  );
}

function isValidBlock(b: unknown): b is Block {
  if (!b || typeof b !== "object") return false;
  const obj = b as Record<string, unknown>;
  const baseValid =
    typeof obj.id === "string" &&
    typeof obj.name === "string" &&
    typeof obj.seatPrefix === "string" &&
    typeof obj.seatStart === "number" &&
    typeof obj.seatCount === "number" &&
    typeof obj.seatsPerRow === "number" &&
    Array.isArray(obj.disabledSeats);
  if (!baseValid) return false;
  if (obj.layout !== undefined && obj.layout !== null) {
    if (!Array.isArray(obj.layout) || !obj.layout.every(isValidSeatRow)) {
      return false;
    }
  }
  if (obj.seatSections !== undefined && obj.seatSections !== null) {
    if (typeof obj.seatSections !== "object" || Array.isArray(obj.seatSections)) {
      return false;
    }
  }
  return true;
}

function isValidShift(s: unknown): s is ShiftConfig {
  if (!s || typeof s !== "object") return false;
  const obj = s as Record<string, unknown>;
  return (
    (obj.id === "morning" || obj.id === "evening" || obj.id === "full_day") &&
    typeof obj.name === "string" &&
    typeof obj.startTime === "string" &&
    typeof obj.endTime === "string" &&
    typeof obj.defaultFee === "number"
  );
}

function isValidAppState(data: unknown): data is AppState {
  if (!data || typeof data !== "object") return false;
  const obj = data as Record<string, unknown>;
  const settings = obj.settings as Record<string, unknown> | undefined;
  if (
    !settings ||
    typeof settings !== "object" ||
    typeof settings.libraryName !== "string" ||
    typeof settings.area !== "string" ||
    typeof settings.ownerPhone !== "string" ||
    typeof settings.upiId !== "string" ||
    !Array.isArray(settings.blocks) ||
    settings.blocks.length === 0 ||
    !settings.blocks.every(isValidBlock) ||
    !Array.isArray(settings.shifts) ||
    settings.shifts.length === 0 ||
    !settings.shifts.every(isValidShift)
  ) {
    return false;
  }
  if (
    !Array.isArray(obj.students) ||
    !Array.isArray(obj.payments) ||
    !Array.isArray(obj.waitingList)
  ) {
    return false;
  }
  const studentsValid = obj.students.every((st) => {
    if (!st || typeof st !== "object") return false;
    const s = st as Record<string, unknown>;
    return (
      typeof s.id === "string" &&
      typeof s.blockId === "string" &&
      typeof s.seatNumber === "number" &&
      typeof s.seatId === "string"
    );
  });
  return studentsValid;
}

export function loadState(): AppState {
  if (typeof window === "undefined") {
    return createSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidAppState(parsed)) {
      const seed = createSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return {
      ...parsed,
      settings: {
        ...parsed.settings,
        joinCode: parsed.settings.joinCode || DEMO_JOIN_CODE,
        attendanceCode:
          parsed.settings.attendanceCode ||
          getDemoStaticAttendanceCode(parsed.settings.joinCode || DEMO_JOIN_CODE),
        reportDay:
          typeof parsed.settings.reportDay === "number"
            ? parsed.settings.reportDay
            : 0,
      },
      students: parsed.students.map((s) => ({
        ...s,
        feeDueDate: resolveMonthlyDueDate(s.joinDate, s.feeDueDate),
        portalToken: s.portalToken || `demo-token-${s.id}`,
      })),
      leftStudents: Array.isArray(parsed.leftStudents)
        ? parsed.leftStudents
        : [],
      paymentClaims:
        Array.isArray(parsed.paymentClaims) && parsed.paymentClaims.length > 0
          ? parsed.paymentClaims
          : createSeedState().paymentClaims,
      payments: parsed.payments.map((p, idx) =>
        p.receiptNo
          ? p
          : {
              ...p,
              receiptNo: `SS-${(p.paidDate || "2026").slice(0, 4)}-${String(
                idx + 1
              ).padStart(3, "0")}`,
            }
      ),
      joinRequests: Array.isArray(parsed.joinRequests)
        ? parsed.joinRequests
        : [],
      attendance: Array.isArray(parsed.attendance)
        ? parsed.attendance
        : createSeedState().attendance,
      staff: Array.isArray(parsed.staff)
        ? parsed.staff
        : createSeedState().staff,
      expenses: Array.isArray(parsed.expenses)
        ? parsed.expenses
        : createSeedState().expenses,
    };
  } catch {
    return createSeedState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetState(): AppState {
  const seed = createSeedState();
  saveState(seed);
  return seed;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
