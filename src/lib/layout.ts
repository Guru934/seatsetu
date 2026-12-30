import { generateId } from "./store";
import {
  Block,
  ExtraSeat,
  LayoutTemplate,
  LibrarySettings,
  RowLayoutType,
  SeatRow,
  Student,
} from "./types";

export const LAYOUT_TEMPLATES: LayoutTemplate[] = [
  {
    id: "patna-100",
    nameKey: "patna100",
    rowCount: 5,
    seatsPerSide: 10,
    layoutType: "double",
    seatStart: 1,
    rowNamePrefix: "Table",
    seatPrefix: "",
  },
  {
    id: "cabin-48",
    nameKey: "cabin48",
    rowCount: 4,
    seatsPerSide: 12,
    layoutType: "cabin",
    seatStart: 1,
    rowNamePrefix: "Cabin Row",
    seatPrefix: "",
  },
  {
    id: "small-32",
    nameKey: "small32",
    rowCount: 2,
    seatsPerSide: 8,
    layoutType: "double",
    seatStart: 1,
    rowNamePrefix: "Table",
    seatPrefix: "",
  },
  {
    id: "wall-30",
    nameKey: "wall30",
    rowCount: 3,
    seatsPerSide: 10,
    layoutType: "single",
    seatStart: 1,
    rowNamePrefix: "Row",
    seatPrefix: "",
  },
];

export const DEFAULT_ROW_NAME_PREFIX: Record<RowLayoutType, string> = {
  double: "Table",
  single: "Row",
  cabin: "Cabin Row",
};

export function getRowSeatCount(row: Pick<SeatRow, "layoutType" | "seatsPerSide">): number {
  const perSide = Math.max(1, Math.floor(row.seatsPerSide));
  return row.layoutType === "double" ? perSide * 2 : perSide;
}

export function getRowSeatEnd(row: SeatRow): number {
  return row.seatStart + getRowSeatCount(row) - 1;
}

export function getRowSeatNumbers(row: SeatRow): number[] {
  const count = getRowSeatCount(row);
  return Array.from({ length: count }, (_, i) => row.seatStart + i);
}

/**
 * Returns physical facing seat order for a row:
 * - double: Side A left-to-right (e.g. 1..10), Side B reversed (e.g. 20..11)
 *   so opposite-facing seats align cleanly across the table strip.
 * - single / cabin: Side A left-to-right, Side B empty.
 */
export function getRowSides(row: SeatRow): { sideA: number[]; sideB: number[] } {
  const perSide = Math.max(1, Math.floor(row.seatsPerSide));
  if (row.layoutType !== "double") {
    return {
      sideA: Array.from({ length: perSide }, (_, i) => row.seatStart + i),
      sideB: [],
    };
  }
  const sideA = Array.from({ length: perSide }, (_, i) => row.seatStart + i);
  const sideB = Array.from(
    { length: perSide },
    (_, i) => row.seatStart + perSide * 2 - 1 - i
  );
  return { sideA, sideB };
}

export function hasStructuredLayout(block: Block): boolean {
  return Array.isArray(block.layout) && block.layout.length > 0;
}

export function getExtraSeats(block: Block): ExtraSeat[] {
  return Array.isArray(block.extraSeats) ? block.extraSeats : [];
}

export function getExtraSeatMeta(
  block: Block,
  seatNumber: number
): ExtraSeat | null {
  if (!Array.isArray(block.extraSeats) || block.extraSeats.length === 0) {
    return null;
  }
  return block.extraSeats.find((e) => e.seatNumber === seatNumber) ?? null;
}

export function isExtraSeat(block: Block, seatNumber: number): boolean {
  return getExtraSeatMeta(block, seatNumber) !== null;
}

export function getNextBlockSeatNumber(block: Block): number {
  const nums = getBlockOrderedSeatNumbers(block);
  if (nums.length === 0) return Math.max(1, block.seatStart);
  return Math.max(...nums) + 1;
}

export function createBulkExtraSeats(
  existing: ExtraSeat[] | undefined,
  existingRegularNums: Set<number>,
  count: number,
  startNumber: number,
  label?: string,
  sectionLabel?: string
): { nextExtraSeats: ExtraSeat[]; addedCount: number } {
  const existingMap = new Set((existing ?? []).map((e) => e.seatNumber));
  const added: ExtraSeat[] = [];
  let cursor = Math.max(1, Math.floor(startNumber));
  const target = Math.max(1, Math.min(100, Math.floor(count)));
  const cleanLabel = label?.trim() || undefined;
  const cleanSection = sectionLabel?.trim() || undefined;

  let guard = 0;
  while (added.length < target && guard < 1000) {
    guard++;
    if (!existingMap.has(cursor) && !existingRegularNums.has(cursor)) {
      added.push({
        seatNumber: cursor,
        ...(cleanLabel ? { label: cleanLabel } : {}),
        ...(cleanSection ? { sectionLabel: cleanSection } : {}),
      });
      existingMap.add(cursor);
    }
    cursor++;
  }

  return {
    nextExtraSeats: [...(existing ?? []), ...added].sort(
      (a, b) => a.seatNumber - b.seatNumber
    ),
    addedCount: added.length,
  };
}

/**
 * Returns all seat numbers in a block in logical numbering order.
 * Supports structured row layouts, extra/corner/wall seats, and legacy flat-grid blocks.
 */
export function getBlockOrderedSeatNumbers(block: Block): number[] {
  const seen = new Set<number>();
  const nums: number[] = [];

  if (hasStructuredLayout(block)) {
    for (const row of block.layout!) {
      for (const n of getRowSeatNumbers(row)) {
        if (!seen.has(n)) {
          seen.add(n);
          nums.push(n);
        }
      }
    }
  } else {
    const count = Math.max(0, Math.floor(block.seatCount));
    for (let idx = 0; idx < count; idx++) {
      const n = block.seatStart + idx;
      if (!seen.has(n)) {
        seen.add(n);
        nums.push(n);
      }
    }
  }

  for (const extra of getExtraSeats(block)) {
    if (!seen.has(extra.seatNumber)) {
      seen.add(extra.seatNumber);
      nums.push(extra.seatNumber);
    }
  }

  return nums;
}

export function findRowForSeat(block: Block, seatNumber: number): SeatRow | null {
  if (!hasStructuredLayout(block)) return null;
  for (const row of block.layout!) {
    const end = getRowSeatEnd(row);
    if (seatNumber >= row.seatStart && seatNumber <= end) {
      return row;
    }
  }
  return null;
}

export function getSeatSectionLabel(block: Block, seatNumber: number): string | null {
  const perSeat = block.seatSections?.[String(seatNumber)]?.trim();
  if (perSeat) return perSeat;
  const extraMeta = getExtraSeatMeta(block, seatNumber);
  if (extraMeta?.sectionLabel?.trim()) return extraMeta.sectionLabel.trim();
  const row = findRowForSeat(block, seatNumber);
  const rowSection = row?.sectionLabel?.trim();
  return rowSection || null;
}

/**
 * Formats table/row context for a seat when useful (e.g. "Table 1" or "Corner").
 * Returns null if the block uses the legacy flat grid.
 */
export function getSeatRowContext(
  settings: LibrarySettings,
  blockId: string,
  seatNumber: number
): string | null {
  const block = settings.blocks.find((b) => b.id === blockId);
  if (!block) return null;
  const row = findRowForSeat(block, seatNumber);
  if (row?.name) return row.name;
  const extra = getExtraSeatMeta(block, seatNumber);
  if (extra) return extra.label || "Extra";
  return null;
}

export interface GenerateRowsParams {
  rowCount: number;
  seatsPerSide: number;
  layoutType: RowLayoutType;
  seatStart: number;
  rowNamePrefix?: string;
  sectionLabel?: string;
}

export function generateSequentialRows(params: GenerateRowsParams): SeatRow[] {
  const count = Math.max(1, Math.min(50, Math.floor(params.rowCount)));
  const perSide = Math.max(1, Math.min(50, Math.floor(params.seatsPerSide)));
  const prefix =
    (params.rowNamePrefix ?? "").trim() ||
    DEFAULT_ROW_NAME_PREFIX[params.layoutType];
  let cursor = Math.max(1, Math.floor(params.seatStart));

  const rows: SeatRow[] = [];
  for (let i = 0; i < count; i++) {
    const row: SeatRow = {
      id: generateId("row"),
      name: `${prefix} ${i + 1}`,
      layoutType: params.layoutType,
      seatsPerSide: perSide,
      seatStart: cursor,
      ...(params.sectionLabel?.trim()
        ? { sectionLabel: params.sectionLabel.trim() }
        : {}),
    };
    rows.push(row);
    cursor += getRowSeatCount(row);
  }
  return rows;
}

/**
 * Recomputes sequential seatStart values across rows starting from initialStart.
 */
export function recomputeRowStarts(rows: SeatRow[], initialStart: number): SeatRow[] {
  let cursor = Math.max(1, Math.floor(initialStart));
  return rows.map((row) => {
    const updated: SeatRow = { ...row, seatStart: cursor };
    cursor += getRowSeatCount(updated);
    return updated;
  });
}

/**
 * Derives backward-compatible Block numeric fields from a structured row list.
 */
export function computeBlockMetricsFromRows(
  rows: SeatRow[],
  fallbackStart = 1,
  fallbackCount = 0,
  extraSeats: ExtraSeat[] = []
): { seatStart: number; seatCount: number; seatsPerRow: number } {
  if (rows.length === 0) {
    return {
      seatStart: Math.max(1, fallbackStart),
      seatCount: Math.max(0, fallbackCount) + extraSeats.length,
      seatsPerRow: 8,
    };
  }
  const seatStart = Math.min(...rows.map((r) => r.seatStart));
  const allNums = new Set<number>();
  for (const r of rows) {
    for (const n of getRowSeatNumbers(r)) {
      allNums.add(n);
    }
  }
  for (const ex of extraSeats) {
    allNums.add(ex.seatNumber);
  }
  const maxPerSide = Math.max(...rows.map((r) => Math.max(1, r.seatsPerSide)));
  return {
    seatStart,
    seatCount: allNums.size,
    seatsPerRow: Math.min(20, maxPerSide),
  };
}

/**
 * Returns all seat numbers between startSeat and endSeat (inclusive)
 * in the block's numbering order, regardless of selection direction.
 */
export function getSeatsInRange(
  block: Block,
  startSeat: number,
  endSeat: number
): number[] {
  const ordered = getBlockOrderedSeatNumbers(block);
  const idxA = ordered.indexOf(startSeat);
  const idxB = ordered.indexOf(endSeat);
  if (idxA === -1 || idxB === -1) return [];
  const low = Math.min(idxA, idxB);
  const high = Math.max(idxA, idxB);
  return ordered.slice(low, high + 1);
}

/**
 * Formats a compact range label like "1–20" or "A-1–A-20".
 */
export function formatRangeLabel(
  prefix: string,
  numbers: number[]
): string {
  if (numbers.length === 0) return "";
  if (numbers.length === 1) return `${prefix}${numbers[0]}`;
  const first = numbers[0];
  const last = numbers[numbers.length - 1];
  return `${prefix}${first}–${prefix}${last}`;
}

/**
 * Checks whether changing a block's rows would orphan any active students.
 */
export function getStudentsAffectedByLayoutChange(
  students: Student[],
  blockId: string,
  newRows: SeatRow[]
): Student[] {
  const validSeats = new Set<number>();
  for (const r of newRows) {
    for (const n of getRowSeatNumbers(r)) {
      validSeats.add(n);
    }
  }
  return students.filter(
    (s) => s.blockId === blockId && !validSeats.has(s.seatNumber)
  );
}

/**
 * Checks whether a seat number array contains duplicate seat numbers.
 */
export function findDuplicateRowSeats(rows: SeatRow[]): number[] {
  const seen = new Set<number>();
  const dupes = new Set<number>();
  for (const r of rows) {
    for (const n of getRowSeatNumbers(r)) {
      if (seen.has(n)) dupes.add(n);
      seen.add(n);
    }
  }
  return [...dupes].sort((a, b) => a - b);
}

/**
 * Applies a section label (or clears it when label is empty) to a list of seats.
 */
export function applySectionLabelToSeats(
  existing: Record<string, string> | undefined,
  seatNumbers: number[],
  label: string
): Record<string, string> {
  const next: Record<string, string> = { ...(existing ?? {}) };
  const trimmed = label.trim();
  for (const num of seatNumbers) {
    const key = String(num);
    if (trimmed) {
      next[key] = trimmed;
    } else {
      delete next[key];
    }
  }
  return next;
}

/**
 * Returns the next available sequential seat number after all existing blocks.
 */
export function getNextAvailableSeatStart(settings: LibrarySettings): number {
  let maxEnd = 0;
  for (const block of settings.blocks) {
    const nums = getBlockOrderedSeatNumbers(block);
    if (nums.length > 0) {
      const localMax = Math.max(...nums);
      if (localMax > maxEnd) maxEnd = localMax;
    }
  }
  return maxEnd + 1;
}
