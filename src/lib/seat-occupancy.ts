import {
  getFeeStatus,
  getSeatDisplayLabel,
  isSeatDisabled,
  makeSeatId,
  shiftsConflict,
} from "./seat-utils";
import {
  Block,
  LibrarySettings,
  SeatFilter,
  SeatOccupancyState,
  SeatStatus,
  Shift,
  ShiftConfig,
  ShiftViewMode,
  Student,
  WaitingEntry,
} from "./types";

export interface ShiftSlotState {
  shift: Shift;
  config: ShiftConfig;
  occupant: Student | null; // direct occupant OR full_day occupant blocking this shift
  feeStatus: Exclude<SeatStatus, "free" | "disabled"> | null;
  isFree: boolean;
  isFullDayHolder: boolean;
}

export interface SeatOccupancySummary {
  blockId: string;
  blockName: string;
  seatId: string;
  seatNumber: number;
  displayLabel: string;
  isDisabled: boolean;
  occupancyState: SeatOccupancyState;
  allOccupants: Student[];
  fullDayOccupant: Student | null;
  shiftSlots: ShiftSlotState[];
  freeShifts: Shift[];
  worstFeeStatus: Exclude<SeatStatus, "free" | "disabled"> | null;
  isAnyShiftFree: boolean;
  isFullDayFree: boolean;
}

const FEE_PRIORITY: Record<Exclude<SeatStatus, "free" | "disabled">, number> = {
  expired: 3,
  expiring: 2,
  occupied: 1,
};

export function getPartialShiftConfigs(settings: LibrarySettings): ShiftConfig[] {
  const nonFull = settings.shifts.filter((s) => s.id !== "full_day");
  if (nonFull.length > 0) return nonFull;
  return settings.shifts;
}

export function getWorstFeeStatus(
  students: Student[]
): Exclude<SeatStatus, "free" | "disabled"> | null {
  if (students.length === 0) return null;
  let worst: Exclude<SeatStatus, "free" | "disabled"> = "occupied";
  for (const s of students) {
    const st = getFeeStatus(s.feeDueDate);
    if (FEE_PRIORITY[st] > FEE_PRIORITY[worst]) {
      worst = st;
    }
  }
  return worst;
}

export function getSeatOccupancySummary(
  block: Block,
  seatNumber: number,
  settings: LibrarySettings,
  students: Student[]
): SeatOccupancySummary {
  const seatId = makeSeatId(block.id, seatNumber);
  const displayLabel = getSeatDisplayLabel(block, seatNumber);
  const disabled = isSeatDisabled(block, seatNumber);
  const allOccupants = students.filter(
    (s) => s.blockId === block.id && s.seatNumber === seatNumber
  );
  const partialConfigs = getPartialShiftConfigs(settings);

  if (disabled) {
    return {
      blockId: block.id,
      blockName: block.name,
      seatId,
      seatNumber,
      displayLabel,
      isDisabled: true,
      occupancyState: "disabled",
      allOccupants,
      fullDayOccupant: null,
      shiftSlots: partialConfigs.map((config) => ({
        shift: config.id,
        config,
        occupant: null,
        feeStatus: null,
        isFree: false,
        isFullDayHolder: false,
      })),
      freeShifts: [],
      worstFeeStatus: null,
      isAnyShiftFree: false,
      isFullDayFree: false,
    };
  }

  const fullDayOccupant = allOccupants.find((s) => s.shift === "full_day") ?? null;

  const shiftSlots: ShiftSlotState[] = partialConfigs.map((config) => {
    const direct = allOccupants.find((s) => s.shift === config.id) ?? null;
    const conflict =
      direct ??
      fullDayOccupant ??
      allOccupants.find((s) => shiftsConflict(s.shift, config.id)) ??
      null;
    const isFree = conflict === null;
    return {
      shift: config.id,
      config,
      occupant: conflict,
      feeStatus: conflict ? getFeeStatus(conflict.feeDueDate) : null,
      isFree,
      isFullDayHolder: conflict?.shift === "full_day",
    };
  });

  const freeShifts = shiftSlots.filter((s) => s.isFree).map((s) => s.shift);
  const bookedSlotsCount = shiftSlots.filter((s) => !s.isFree).length;

  let occupancyState: SeatOccupancyState = "free";
  if (fullDayOccupant || (shiftSlots.length > 0 && bookedSlotsCount === shiftSlots.length)) {
    occupancyState = "full";
  } else if (bookedSlotsCount > 0 || allOccupants.length > 0) {
    occupancyState = "half";
  }

  return {
    blockId: block.id,
    blockName: block.name,
    seatId,
    seatNumber,
    displayLabel,
    isDisabled: false,
    occupancyState,
    allOccupants,
    fullDayOccupant,
    shiftSlots,
    freeShifts,
    worstFeeStatus: getWorstFeeStatus(allOccupants),
    isAnyShiftFree: freeShifts.length > 0,
    isFullDayFree: allOccupants.length === 0,
  };
}

export function isSeatFreeForShift(
  summary: SeatOccupancySummary,
  shift: Shift
): boolean {
  if (summary.isDisabled) return false;
  if (shift === "full_day") return summary.isFullDayFree;
  const slot = summary.shiftSlots.find((s) => s.shift === shift);
  if (slot) return slot.isFree;
  return !summary.allOccupants.some((s) => shiftsConflict(s.shift, shift));
}

export function getPrimaryOccupantForView(
  summary: SeatOccupancySummary,
  viewMode: ShiftViewMode
): Student | null {
  if (summary.isDisabled) return null;
  if (viewMode === "all") {
    if (summary.fullDayOccupant) return summary.fullDayOccupant;
    if (summary.allOccupants.length === 0) return null;
    return [...summary.allOccupants].sort(
      (a, b) =>
        FEE_PRIORITY[getFeeStatus(b.feeDueDate)] -
        FEE_PRIORITY[getFeeStatus(a.feeDueDate)]
    )[0];
  }
  if (viewMode === "full_day") {
    if (summary.fullDayOccupant) return summary.fullDayOccupant;
    if (summary.allOccupants.length === 0) return null;
    return [...summary.allOccupants].sort(
      (a, b) =>
        FEE_PRIORITY[getFeeStatus(b.feeDueDate)] -
        FEE_PRIORITY[getFeeStatus(a.feeDueDate)]
    )[0];
  }
  return summary.shiftSlots.find((s) => s.shift === viewMode)?.occupant ?? null;
}

export function getFeeStatusForView(
  summary: SeatOccupancySummary,
  viewMode: ShiftViewMode
): Exclude<SeatStatus, "free" | "disabled"> | null {
  if (summary.isDisabled) return null;
  if (viewMode === "all" || viewMode === "full_day") {
    return summary.worstFeeStatus;
  }
  return summary.shiftSlots.find((s) => s.shift === viewMode)?.feeStatus ?? null;
}

export function matchesSeatFilter(
  summary: SeatOccupancySummary,
  filter: SeatFilter,
  viewMode: ShiftViewMode
): boolean {
  if (filter === "all") return true;
  if (summary.isDisabled) return false;
  if (filter === "free") return summary.occupancyState === "free";
  if (filter === "any_free") return summary.isAnyShiftFree;
  if (filter === "half") return summary.occupancyState === "half";
  if (filter === "full") return summary.occupancyState === "full";
  if (filter === "due") {
    const feeStatus = getFeeStatusForView(summary, viewMode);
    return feeStatus === "expired" || feeStatus === "expiring";
  }
  if (filter.startsWith("free_shift:")) {
    const shift = filter.slice("free_shift:".length) as Shift;
    return isSeatFreeForShift(summary, shift);
  }
  return true;
}

export interface SeatFilterCounts {
  total: number;
  completelyFree: number;
  anyFree: number;
  half: number;
  full: number;
  due: number;
  disabled: number;
  freeByShift: Record<string, number>;
}

export function computeSeatFilterCounts(
  summaries: SeatOccupancySummary[],
  settings: LibrarySettings,
  viewMode: ShiftViewMode
): SeatFilterCounts {
  const partialConfigs = getPartialShiftConfigs(settings);
  const freeByShift: Record<string, number> = {};
  for (const cfg of partialConfigs) {
    freeByShift[cfg.id] = 0;
  }

  const counts: SeatFilterCounts = {
    total: summaries.length,
    completelyFree: 0,
    anyFree: 0,
    half: 0,
    full: 0,
    due: 0,
    disabled: 0,
    freeByShift,
  };

  for (const s of summaries) {
    if (s.isDisabled) {
      counts.disabled++;
      continue;
    }
    if (s.occupancyState === "free") counts.completelyFree++;
    if (s.occupancyState === "half") counts.half++;
    if (s.occupancyState === "full") counts.full++;
    if (s.isAnyShiftFree) counts.anyFree++;

    const feeStatus = getFeeStatusForView(s, viewMode);
    if (feeStatus === "expired" || feeStatus === "expiring") {
      counts.due++;
    }

    for (const cfg of partialConfigs) {
      if (isSeatFreeForShift(s, cfg.id)) {
        counts.freeByShift[cfg.id] = (counts.freeByShift[cfg.id] ?? 0) + 1;
      }
    }
  }

  return counts;
}

export interface ShiftOccupancySummary {
  shiftId: Shift;
  shiftName: string;
  studentsCount: number; // directly enrolled in this shift
  overlapBlockedCount: number; // seats blocked by another overlapping shift (e.g. full_day blocking morning, or morning/evening blocking full_day)
  occupiedSeats: number; // total enabled seats unavailable for this shift
  freeSeats: number; // total enabled seats free for this shift
  totalEnabledSeats: number;
  occupancyPct: number;
}

export interface LibraryOccupancySummary {
  totalSeats: number;
  disabledSeats: number;
  enabledSeats: number;
  freeSeats: number; // completely empty physical seats (0 students)
  halfSeats: number; // half-booked physical seats (partial shift open)
  fullSeats: number; // full-booked physical seats (full_day or all partial shifts booked)
  occupiedSeats: number; // physical seats with >= 1 student (halfSeats + fullSeats)
  anyShiftFreeSeats: number; // physical seats with >= 1 shift open (freeSeats + halfSeats)
  occupancyPct: number;
  shifts: ShiftOccupancySummary[];
}

/**
 * Single source of truth for library-wide physical and shift-wise seat counts.
 * Used across Dashboard, Reports, and Seat Map so every number always matches.
 */
export function computeLibraryOccupancySummary(
  settings: LibrarySettings,
  students: Student[]
): LibraryOccupancySummary {
  const summaries: SeatOccupancySummary[] = [];
  for (const block of settings.blocks) {
    const validSeatNumbers = new Set(
      block.layout && block.layout.length > 0
        ? block.layout.flatMap((r) => {
            const count =
              r.layoutType === "double" ? r.seatsPerSide * 2 : r.seatsPerSide;
            return Array.from({ length: count }, (_, i) => r.seatStart + i);
          })
        : Array.from({ length: block.seatCount }, (_, i) => block.seatStart + i)
    );
    if (block.extraSeats && block.extraSeats.length > 0) {
      for (const ex of block.extraSeats) validSeatNumbers.add(ex.seatNumber);
    }
    for (const seatNumber of validSeatNumbers) {
      summaries.push(getSeatOccupancySummary(block, seatNumber, settings, students));
    }
  }

  const totalSeats = summaries.length;
  let disabledSeats = 0;
  let freeSeats = 0;
  let halfSeats = 0;
  let fullSeats = 0;
  let anyShiftFreeSeats = 0;

  for (const s of summaries) {
    if (s.isDisabled) {
      disabledSeats++;
      continue;
    }
    if (s.occupancyState === "free") freeSeats++;
    else if (s.occupancyState === "half") halfSeats++;
    else if (s.occupancyState === "full") fullSeats++;

    if (s.isAnyShiftFree) anyShiftFreeSeats++;
  }

  const enabledSeats = Math.max(0, totalSeats - disabledSeats);
  const occupiedSeats = halfSeats + fullSeats;
  const occupancyPct = Math.round(
    (occupiedSeats / Math.max(1, enabledSeats)) * 100
  );

  const shifts: ShiftOccupancySummary[] = settings.shifts.map((shift) => {
    const directStudents = students.filter((s) => s.shift === shift.id);
    const directSeatSet = new Set(directStudents.map((s) => s.seatId));

    let freeCount = 0;
    let occupiedCount = 0;
    for (const s of summaries) {
      if (s.isDisabled) continue;
      if (isSeatFreeForShift(s, shift.id)) {
        freeCount++;
      } else {
        occupiedCount++;
      }
    }

    const overlapBlockedCount = Math.max(0, occupiedCount - directSeatSet.size);
    const shiftPct = Math.round(
      (occupiedCount / Math.max(1, enabledSeats)) * 100
    );

    return {
      shiftId: shift.id,
      shiftName: shift.name,
      studentsCount: directStudents.length,
      overlapBlockedCount,
      occupiedSeats: occupiedCount,
      freeSeats: freeCount,
      totalEnabledSeats: enabledSeats,
      occupancyPct: shiftPct,
    };
  });

  return {
    totalSeats,
    disabledSeats,
    enabledSeats,
    freeSeats,
    halfSeats,
    fullSeats,
    occupiedSeats,
    anyShiftFreeSeats,
    occupancyPct,
    shifts,
  };
}

export function getWaitingSuggestionForShift(
  waitingList: WaitingEntry[],
  shift: Shift
): WaitingEntry | null {
  if (waitingList.length === 0) return null;
  const exact = waitingList.find((w) => w.preferredShift === shift);
  if (exact) return exact;
  if (shift === "full_day") return waitingList[0];
  return null;
}

export function getBestWaitingSuggestionForSeat(
  waitingList: WaitingEntry[],
  summary: SeatOccupancySummary
): { entry: WaitingEntry; shift: Shift } | null {
  if (summary.isDisabled || waitingList.length === 0) return null;
  if (summary.isFullDayFree) {
    const fullDayWaiting = waitingList.find((w) => w.preferredShift === "full_day");
    if (fullDayWaiting) return { entry: fullDayWaiting, shift: "full_day" };
  }
  for (const freeShift of summary.freeShifts) {
    const match = waitingList.find((w) => w.preferredShift === freeShift);
    if (match) return { entry: match, shift: freeShift };
  }
  return null;
}
