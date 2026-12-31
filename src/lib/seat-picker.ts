import {
  findRowForSeat,
  getExtraSeatMeta,
  getRowSeatNumbers,
  getSeatSectionLabel,
} from "./layout";
import { getSeatOccupancySummary, isSeatFreeForShift } from "./seat-occupancy";
import { getShiftLabel } from "./seat-utils";
import {
  Block,
  LibrarySettings,
  SeatOccupancyState,
  Shift,
  Student,
} from "./types";

export type SeatPickerCellStatus =
  | "free"
  | "half_free"
  | "booked"
  | "disabled";

export interface SeatPickerCellInfo {
  blockId: string;
  blockName: string;
  seatNumber: number;
  seatId: string;
  displayLabel: string;
  status: SeatPickerCellStatus;
  selectable: boolean;
  occupancyState: SeatOccupancyState;
  sectionLabel: string | null;
  occupantFirstNames: string[];
  sameSeatSharer: Student | null;
  freeShifts: Shift[];
  isSuggested: boolean;
}

export interface SeatContextInfo {
  seatId: string;
  displayLabel: string;
  blockName: string;
  rowName: string | null;
  sectionLabel: string | null;
  sameSeatSharers: Student[];
  neighbors: Student[];
  status: SeatPickerCellStatus;
}

/**
 * Returns the visual picker status for a seat under a specific target shift.
 * `excludeStudentId` ensures the student's own current seat stays selectable when editing.
 */
export function getSeatPickerCellInfo(
  block: Block,
  seatNumber: number,
  settings: LibrarySettings,
  students: Student[],
  targetShift: Shift,
  topSuggestedSeatId: string | null,
  excludeStudentId?: string
): SeatPickerCellInfo {
  const filtered = excludeStudentId
    ? students.filter((s) => s.id !== excludeStudentId)
    : students;
  const summary = getSeatOccupancySummary(block, seatNumber, settings, filtered);
  const sectionLabel = getSeatSectionLabel(block, seatNumber);

  let status: SeatPickerCellStatus;
  let selectable = false;

  if (summary.isDisabled) {
    status = "disabled";
    selectable = false;
  } else if (isSeatFreeForShift(summary, targetShift)) {
    status = summary.occupancyState === "half" ? "half_free" : "free";
    selectable = true;
  } else {
    status = "booked";
    selectable = false;
  }

  return {
    blockId: block.id,
    blockName: block.name,
    seatNumber,
    seatId: summary.seatId,
    displayLabel: summary.displayLabel,
    status,
    selectable,
    occupancyState: summary.occupancyState,
    sectionLabel,
    occupantFirstNames: summary.allOccupants.map((s) => s.name.split(" ")[0]),
    sameSeatSharer:
      status === "half_free" ? summary.allOccupants[0] ?? null : null,
    freeShifts: summary.freeShifts,
    isSuggested: selectable && topSuggestedSeatId === summary.seatId,
  };
}

/**
 * Returns rich context for a selected seat: block, table/row, section,
 * same-seat shift sharers, and closest seated neighbors on the same row/table.
 */
export function getSeatContextInfo(
  settings: LibrarySettings,
  students: Student[],
  blockId: string,
  seatNumber: number,
  targetShift: Shift,
  excludeStudentId?: string
): SeatContextInfo | null {
  const block = settings.blocks.find((b) => b.id === blockId);
  if (!block) return null;

  const filtered = excludeStudentId
    ? students.filter((s) => s.id !== excludeStudentId)
    : students;

  const cell = getSeatPickerCellInfo(
    block,
    seatNumber,
    settings,
    students,
    targetShift,
    null,
    excludeStudentId
  );

  const row = findRowForSeat(block, seatNumber);
  const extraMeta = getExtraSeatMeta(block, seatNumber);
  const rowName = row?.name ?? (extraMeta ? extraMeta.label ?? "Extra" : null);

  const sameSeatSharers = filtered.filter(
    (s) => s.blockId === block.id && s.seatNumber === seatNumber
  );

  let rowSeats: Set<number>;
  if (row) {
    rowSeats = new Set(getRowSeatNumbers(row));
  } else if (extraMeta) {
    rowSeats = new Set((block.extraSeats ?? []).map((e) => e.seatNumber));
  } else {
    rowSeats = new Set(
      filtered
        .filter(
          (s) =>
            s.blockId === block.id &&
            s.seatNumber !== seatNumber &&
            Math.abs(s.seatNumber - seatNumber) <= 2
        )
        .map((s) => s.seatNumber)
    );
  }

  const neighbors = filtered
    .filter(
      (s) =>
        s.blockId === block.id &&
        s.seatNumber !== seatNumber &&
        rowSeats.has(s.seatNumber)
    )
    .sort(
      (a, b) =>
        Math.abs(a.seatNumber - seatNumber) -
        Math.abs(b.seatNumber - seatNumber)
    )
    .slice(0, 3);

  return {
    seatId: cell.seatId,
    displayLabel: cell.displayLabel,
    blockName: block.name,
    rowName,
    sectionLabel: cell.sectionLabel,
    sameSeatSharers,
    neighbors,
    status: cell.status,
  };
}

/**
 * Formats a concise single-line summary:
 * "Seat 6 · Hall A · Table 1 · Paas me: Priya (Morning), Rahul (Evening)"
 */
export function formatSeatContextLine(
  info: SeatContextInfo,
  settings: LibrarySettings,
  lang: "en" | "hinglish"
): string {
  const isHi = lang === "hinglish";
  const parts: string[] = [`Seat ${info.displayLabel}`];
  parts.push(info.blockName);
  if (info.rowName) parts.push(info.rowName);
  if (info.sectionLabel) parts.push(info.sectionLabel);

  const nearbyPeople: string[] = [];
  for (const s of info.sameSeatSharers) {
    const first = s.name.split(" ")[0];
    const sh = getShiftLabel(settings, s.shift);
    nearbyPeople.push(`${first} (${sh})`);
  }
  for (const n of info.neighbors) {
    if (nearbyPeople.length >= 3) break;
    const first = n.name.split(" ")[0];
    const sh = getShiftLabel(settings, n.shift);
    nearbyPeople.push(`${first} (${sh})`);
  }

  if (nearbyPeople.length > 0) {
    parts.push(
      `${isHi ? "Paas me" : "Nearby"}: ${nearbyPeople.join(", ")}`
    );
  } else {
    parts.push(isHi ? "Paas me: koi nahi" : "Nearby: empty");
  }

  return parts.join(" · ");
}

/**
 * Returns a short single-letter gender-section badge for compact seat cells ("G" or "B").
 * Non-gender labels like "AC" or "Quiet" are already shown in full on the table/row header.
 */
export function getShortSectionBadge(
  sectionLabel: string | null | undefined
): string | null {
  const norm = (sectionLabel ?? "").trim().toLowerCase();
  if (!norm) return null;
  if (
    norm.includes("girl") ||
    norm.includes("female") ||
    norm.includes("ladies") ||
    norm.includes("mahila") ||
    norm.includes("ladki")
  ) {
    return "G";
  }
  if (
    norm.includes("boy") ||
    norm.includes("male") ||
    norm.includes("gents") ||
    norm.includes("ladke") ||
    norm.includes("ladka")
  ) {
    return "B";
  }
  return null;
}
