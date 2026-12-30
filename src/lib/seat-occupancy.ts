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
