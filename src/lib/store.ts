import { DEMO_JOIN_CODE } from "./join-utils";
import { getDemoStaticAttendanceCode } from "./attendance";
import { resolveMonthlyDueDate, todayISO } from "./date";
import { clearReviewStateForTokens } from "./review-prompt";
import { createSeedState } from "./seed";
import { AppState, Block, SeatRow, ShiftConfig } from "./types";

const STORAGE_KEY = "seatsetu_demo_state_v3";
const DEMO_DATE_KEY = "seatsetu_demo_seed_date";
const DEMO_DIRTY_KEY = "seatsetu_demo_dirty";

export function isDemoDirty(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DEMO_DIRTY_KEY) === "1";
  } catch {
    return false;
  }
}

function writeFreshSeed(): AppState {
  const seed = createSeedState();
  try {
    const demoTokens: string[] = [];
    const existingRaw = window.localStorage.getItem(STORAGE_KEY);
    if (existingRaw) {
      try {
        const parsed = JSON.parse(existingRaw) as {
          students?: Array<{ id?: unknown; portalToken?: unknown }>;
        };
        if (Array.isArray(parsed.students)) {
          for (const st of parsed.students) {
            if (
              typeof st?.portalToken === "string" &&
              st.portalToken.startsWith("demo-token-")
            ) {
              demoTokens.push(st.portalToken);
            } else if (typeof st?.id === "string") {
              demoTokens.push(`demo-token-${st.id}`);
            }
          }
        }
      } catch {
        // ignore invalid prior JSON
      }
    }
    for (const st of seed.students) {
      const token = st.portalToken || `demo-token-${st.id}`;
      if (token.startsWith("demo-token-")) {
        demoTokens.push(token);
      }
    }
    clearReviewStateForTokens(demoTokens);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    window.localStorage.setItem(DEMO_DATE_KEY, todayISO());
    window.localStorage.removeItem(DEMO_DIRTY_KEY);
  } catch {
    // ignore storage quota errors
  }
  return seed;
}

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
    const today = todayISO();
    const savedDate = window.localStorage.getItem(DEMO_DATE_KEY);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw || savedDate !== today) {
      return writeFreshSeed();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidAppState(parsed)) {
      return writeFreshSeed();
    }
    const dirty = isDemoDirty();
    let fallbackSeed: AppState | null = null;
    const getFallbackSeed = (): AppState => {
      if (!fallbackSeed) fallbackSeed = createSeedState();
      return fallbackSeed;
    };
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
        googleReviewUrl:
          typeof parsed.settings.googleReviewUrl === "string"
            ? parsed.settings.googleReviewUrl
            : dirty
            ? undefined
            : getFallbackSeed().settings.googleReviewUrl,
        noticeText:
          typeof parsed.settings.noticeText === "string"
            ? parsed.settings.noticeText
            : undefined,
        noticeUpdatedAt:
          typeof parsed.settings.noticeUpdatedAt === "string"
            ? parsed.settings.noticeUpdatedAt
            : undefined,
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
    window.localStorage.setItem(DEMO_DATE_KEY, todayISO());
    window.localStorage.setItem(DEMO_DIRTY_KEY, "1");
  } catch {
    // ignore storage quota errors
  }
}

export function resetState(): AppState {
  if (typeof window === "undefined") {
    return createSeedState();
  }
  return writeFreshSeed();
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
