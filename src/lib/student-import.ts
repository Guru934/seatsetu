import { suggestSeats } from "./auto-assign";
import { addMonths, todayISO } from "./date";
import { getBlockOrderedSeatNumbers } from "./layout";
import { makeSeatId, shiftsConflict } from "./seat-utils";
import {
  Block,
  EXAM_TARGETS,
  ExamTarget,
  LibrarySettings,
  Shift,
  Student,
} from "./types";

export interface ImportRowError {
  code:
    | "missing_name"
    | "invalid_mobile"
    | "duplicate_mobile_existing"
    | "duplicate_mobile_batch"
    | "invalid_shift"
    | "seat_not_found"
    | "seat_disabled"
    | "seat_occupied"
    | "seat_duplicate_batch"
    | "no_free_seat"
    | "invalid_fee";
  messageEn: string;
  messageHinglish: string;
}

export interface ParsedStudentRow {
  rowNumber: number; // 1-indexed data row
  rawName: string;
  rawMobile: string;
  rawShift: string;
  rawSeat: string;
  rawFee: string;
  rawDueDate: string;
  rawExam: string;
}

export interface ImportPreviewRow {
  rowNumber: number;
  status: "valid" | "error" | "duplicate";
  errors: ImportRowError[];
  autoAssignedSeat: boolean;
  raw: ParsedStudentRow;
  resolved?: {
    name: string;
    phone: string;
    shift: Shift;
    blockId: string;
    seatNumber: number;
    seatId: string;
    seatLabel: string;
    monthlyFee: number;
    feeDueDate: string;
    joinDate: string;
    examTarget: ExamTarget;
  };
}

export interface ImportPreviewSummary {
  rows: ImportPreviewRow[];
  validCount: number;
  errorCount: number;
  duplicateCount: number;
  validStudents: NonNullable<ImportPreviewRow["resolved"]>[];
}

/**
 * Generates CSV template string for bulk student import.
 */
export function buildStudentImportTemplateCSV(settings?: LibrarySettings): string {
  const mFee =
    settings?.shifts.find((s) => s.id === "morning")?.defaultFee ?? 600;
  const eFee =
    settings?.shifts.find((s) => s.id === "evening")?.defaultFee ?? 600;
  const fFee =
    settings?.shifts.find((s) => s.id === "full_day")?.defaultFee ?? 1000;
  const due = addMonths(todayISO(), 1);

  const lines = [
    "Naam,Mobile,Shift,Seat number,Fee,Due date,Exam",
    `Ravi Kumar,9876500101,Morning,,${mFee},${due},BPSC`,
    `Neha Verma,9876500102,Evening,,${eFee},${due},SSC`,
    `Amit Raj,9876500103,Full Day,,${fFee},${due},UPSC`,
  ];
  return lines.join("\n");
}

/**
 * Sample CSV text for trying bulk import in Demo mode (shows valid, error, and duplicate rows).
 */
export function getSampleImportText(
  settings: LibrarySettings,
  existingStudents: Student[] = []
): string {
  const due = addMonths(todayISO(), 1);
  const mFee =
    settings.shifts.find((s) => s.id === "morning")?.defaultFee ?? 600;
  const eFee =
    settings.shifts.find((s) => s.id === "evening")?.defaultFee ?? 600;
  const fFee =
    settings.shifts.find((s) => s.id === "full_day")?.defaultFee ?? 1000;
  const existingPhone = existingStudents[0]?.phone || "9835011201";

  return [
    "Naam,Mobile,Shift,Seat number,Fee,Due date,Exam",
    `Saurabh Mishra,9876511201,Morning,,${mFee},${due},BPSC`,
    `Kavita Kumari,9876511202,Evening,,${eFee},${due},SSC`,
    `Vikash Yadav,9876511203,Full Day,,${fFee},${due},UPSC`,
    `Wrong Phone,98765,Morning,,${mFee},${due},Banking`,
    `Bad Shift,9876511204,Night,,${mFee},${due},Other`,
    `Duplicate Demo,${existingPhone},Morning,,${mFee},${due},BPSC`,
  ].join("\n");
}

/**
 * Parses delimited text (CSV or TSV pasted from Excel/Google Sheets).
 * Zero external dependencies — handles quoted values, commas, and BOM.
 */
export function parseDelimitedTable(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawLines = clean
    .split("\n")
    .filter((line) => line.trim().length > 0);
  if (rawLines.length === 0) return [];

  // Detect delimiter from first line: tab (Excel paste) vs comma (CSV)
  const firstLine = rawLines[0];
  const delimiter =
    firstLine.split("\t").length > firstLine.split(",").length ? "\t" : ",";

  const rows: string[][] = [];
  for (const line of rawLines) {
    if (delimiter === "\t") {
      rows.push(line.split("\t").map((cell) => cell.trim()));
      continue;
    }
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isHeaderRow(cells: string[]): boolean {
  const joined = cells.map(normalizeHeader).join(" ");
  return (
    joined.includes("naam") ||
    joined.includes("name") ||
    joined.includes("mobile") ||
    joined.includes("phone") ||
    joined.includes("shift")
  );
}

function mapColumns(headerRow: string[]) {
  const cols = {
    name: -1,
    mobile: -1,
    shift: -1,
    seat: -1,
    fee: -1,
    dueDate: -1,
    exam: -1,
  };
  headerRow.forEach((cell, idx) => {
    const h = normalizeHeader(cell);
    if (cols.name === -1 && (h.includes("naam") || h.includes("name"))) {
      cols.name = idx;
    } else if (
      cols.mobile === -1 &&
      (h.includes("mobile") || h.includes("phone") || h.includes("number") && !h.includes("seat"))
    ) {
      cols.mobile = idx;
    } else if (cols.shift === -1 && h.includes("shift")) {
      cols.shift = idx;
    } else if (cols.seat === -1 && h.includes("seat")) {
      cols.seat = idx;
    } else if (cols.fee === -1 && (h.includes("fee") || h.includes("amount"))) {
      cols.fee = idx;
    } else if (cols.dueDate === -1 && (h.includes("due") || h.includes("date"))) {
      cols.dueDate = idx;
    } else if (
      cols.exam === -1 &&
      (h.includes("exam") || h.includes("course") || h.includes("target"))
    ) {
      cols.exam = idx;
    }
  });
  return cols;
}

function cleanPhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits;
}

function parseShiftInput(raw: string, settings: LibrarySettings): Shift | null {
  const clean = raw.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!clean) return null;

  // Check exact match against configured shift names
  for (const s of settings.shifts) {
    const sName = s.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (clean === s.id.replace(/[^a-z0-9]/g, "") || clean === sName) {
      return s.id;
    }
  }

  if (["m", "morning", "subah", "am"].includes(clean)) return "morning";
  if (["e", "evening", "shaam", "sham", "pm", "afternoon"].includes(clean))
    return "evening";
  if (["f", "full", "fullday", "fd", "allday", "whole"].includes(clean))
    return "full_day";

  return null;
}

function parseDueDate(raw: string): string {
  const s = raw.trim();
  const defaultDue = addMonths(todayISO(), 1);
  if (!s) return defaultDue;

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const dt = new Date(`${s}T00:00:00`);
    if (!Number.isNaN(dt.getTime())) return s;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yyyy = dmy[3];
    const iso = `${yyyy}-${mm}-${dd}`;
    const dt = new Date(`${iso}T00:00:00`);
    if (!Number.isNaN(dt.getTime())) return iso;
  }

  return defaultDue;
}

function parseExamTarget(raw: string): ExamTarget {
  const clean = raw.trim().toLowerCase();
  if (!clean) return "Other";
  const match = EXAM_TARGETS.find((e) => e.toLowerCase() === clean);
  if (match) return match;
  if (clean.includes("bpsc")) return "BPSC";
  if (clean.includes("upsc") || clean.includes("ias")) return "UPSC";
  if (clean.includes("ssc")) return "SSC";
  if (clean.includes("bank") || clean.includes("ibps") || clean.includes("sbi"))
    return "Banking";
  if (clean.includes("neet")) return "NEET";
  if (clean.includes("jee") || clean.includes("iit")) return "JEE";
  return "Other";
}

function findSeatInBlocks(
  rawSeat: string,
  blocks: Block[]
): { block: Block; seatNumber: number } | null {
  const clean = rawSeat.trim();
  if (!clean) return null;

  // Try matching prefix + number (e.g. "A12", "B-5")
  const upper = clean.toUpperCase();
  for (const b of blocks) {
    const pref = (b.seatPrefix || "").toUpperCase();
    const validSeats = getBlockOrderedSeatNumbers(b);
    for (const num of validSeats) {
      if (upper === `${pref}${num}` || upper === `${pref}-${num}`) {
        return { block: b, seatNumber: num };
      }
    }
  }

  // Try plain number (e.g. "14")
  const numMatch = clean.match(/\d+/);
  if (numMatch) {
    const n = Number(numMatch[0]);
    for (const b of blocks) {
      const validSeats = getBlockOrderedSeatNumbers(b);
      if (validSeats.includes(n)) {
        return { block: b, seatNumber: n };
      }
    }
  }

  return null;
}

/**
 * Parses and validates raw CSV/TSV text against current library settings and existing students.
 * Supports optional smart auto-assign when seat number is left blank.
 */
export function buildImportPreview(params: {
  rawText: string;
  settings: LibrarySettings;
  existingStudents: Student[];
  autoAssignSeat: boolean;
}): ImportPreviewSummary {
  const { rawText, settings, existingStudents, autoAssignSeat } = params;
  const table = parseDelimitedTable(rawText);
  if (table.length === 0) {
    return {
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
      validStudents: [],
    };
  }

  const hasHeader = isHeaderRow(table[0]);
  const cols = hasHeader
    ? mapColumns(table[0])
    : { name: 0, mobile: 1, shift: 2, seat: 3, fee: 4, dueDate: 5, exam: 6 };
  const dataRows = hasHeader ? table.slice(1) : table;

  const existingPhones = new Set(
    existingStudents.map((s) => cleanPhone(s.phone)).filter(Boolean)
  );
  const seenBatchPhones = new Set<string>();

  // Virtual student pool grows as valid rows are accepted so batch conflicts & auto-assign stay accurate
  const virtualStudents: Student[] = [...existingStudents];

  const today = todayISO();
  const previewRows: ImportPreviewRow[] = [];

  dataRows.forEach((cells, idx) => {
    const raw: ParsedStudentRow = {
      rowNumber: idx + 1,
      rawName: (cols.name >= 0 ? cells[cols.name] : cells[0]) ?? "",
      rawMobile: (cols.mobile >= 0 ? cells[cols.mobile] : cells[1]) ?? "",
      rawShift: (cols.shift >= 0 ? cells[cols.shift] : cells[2]) ?? "",
      rawSeat: (cols.seat >= 0 ? cells[cols.seat] : cells[3]) ?? "",
      rawFee: (cols.fee >= 0 ? cells[cols.fee] : cells[4]) ?? "",
      rawDueDate: (cols.dueDate >= 0 ? cells[cols.dueDate] : cells[5]) ?? "",
      rawExam: (cols.exam >= 0 ? cells[cols.exam] : cells[6]) ?? "",
    };

    const errors: ImportRowError[] = [];
    let isDuplicate = false;

    const name = raw.rawName.trim();
    if (name.length < 2) {
      errors.push({
        code: "missing_name",
        messageEn: "Name is required",
        messageHinglish: "Naam zaruri hai",
      });
    }

    const phone = cleanPhone(raw.rawMobile);
    if (phone.length !== 10) {
      errors.push({
        code: "invalid_mobile",
        messageEn: "Invalid mobile (need 10 digits)",
        messageHinglish: "Mobile galat (10 digit chahiye)",
      });
    } else if (existingPhones.has(phone)) {
      isDuplicate = true;
      errors.push({
        code: "duplicate_mobile_existing",
        messageEn: "Duplicate mobile (already exists)",
        messageHinglish: "Duplicate mobile — pehle se maujood",
      });
    } else if (seenBatchPhones.has(phone)) {
      isDuplicate = true;
      errors.push({
        code: "duplicate_mobile_batch",
        messageEn: "Duplicate mobile in this list",
        messageHinglish: "Duplicate mobile (is list me 2 baar)",
      });
    }

    const shift = parseShiftInput(raw.rawShift, settings);
    if (!shift) {
      errors.push({
        code: "invalid_shift",
        messageEn: `Shift not found ("${raw.rawShift || "blank"}")`,
        messageHinglish: `Shift nahi mila ("${raw.rawShift || "khaali"}")`,
      });
    }

    const defaultFee = shift
      ? settings.shifts.find((s) => s.id === shift)?.defaultFee ?? 600
      : 600;
    let monthlyFee = defaultFee;
    if (raw.rawFee.trim()) {
      const cleanedFee = Number(raw.rawFee.replace(/[^0-9.]/g, ""));
      if (!Number.isFinite(cleanedFee) || cleanedFee <= 0) {
        errors.push({
          code: "invalid_fee",
          messageEn: "Invalid fee amount",
          messageHinglish: "Fee amount galat hai",
        });
      } else {
        monthlyFee = Math.round(cleanedFee);
      }
    }

    let resolvedBlockId = "";
    let resolvedSeatNumber = 0;
    let resolvedSeatLabel = "";
    let autoAssigned = false;

    if (shift) {
      if (raw.rawSeat.trim()) {
        const found = findSeatInBlocks(raw.rawSeat, settings.blocks);
        if (!found) {
          errors.push({
            code: "seat_not_found",
            messageEn: `Seat "${raw.rawSeat}" not found`,
            messageHinglish: `Seat "${raw.rawSeat}" nahi mili`,
          });
        } else if (found.block.disabledSeats.includes(found.seatNumber)) {
          errors.push({
            code: "seat_disabled",
            messageEn: `Seat ${found.block.seatPrefix}${found.seatNumber} is blocked`,
            messageHinglish: `Seat ${found.block.seatPrefix}${found.seatNumber} band hai`,
          });
        } else {
          const seatId = makeSeatId(found.block.id, found.seatNumber);
          const conflict = virtualStudents.find(
            (s) => s.seatId === seatId && shiftsConflict(s.shift, shift)
          );
          if (conflict) {
            errors.push({
              code: conflict.id.startsWith("__import_")
                ? "seat_duplicate_batch"
                : "seat_occupied",
              messageEn: conflict.id.startsWith("__import_")
                ? `Seat ${found.block.seatPrefix}${found.seatNumber} already taken in this import`
                : `Seat ${found.block.seatPrefix}${found.seatNumber} is occupied`,
              messageHinglish: conflict.id.startsWith("__import_")
                ? `Seat ${found.block.seatPrefix}${found.seatNumber} is import me pehle le li gayi`
                : `Seat ${found.block.seatPrefix}${found.seatNumber} bhari hui hai`,
            });
          } else {
            resolvedBlockId = found.block.id;
            resolvedSeatNumber = found.seatNumber;
            resolvedSeatLabel = `${found.block.seatPrefix}${found.seatNumber}`;
          }
        }
      } else if (autoAssignSeat) {
        const examTarget = parseExamTarget(raw.rawExam);
        const suggestions = suggestSeats(
          { shift, examTarget },
          settings,
          virtualStudents
        );
        const best = suggestions[0];
        if (!best) {
          errors.push({
            code: "no_free_seat",
            messageEn: "No free seat available for this shift",
            messageHinglish: "Is shift me koi khaali seat nahi bachi",
          });
        } else {
          resolvedBlockId = best.blockId;
          resolvedSeatNumber = best.seatNumber;
          const blk = settings.blocks.find((b) => b.id === best.blockId);
          resolvedSeatLabel = `${blk?.seatPrefix ?? ""}${best.seatNumber}`;
          autoAssigned = true;
        }
      } else {
        errors.push({
          code: "seat_not_found",
          messageEn: "Seat missing (turn on auto-assign)",
          messageHinglish: "Seat nahi di (auto-assign on karein)",
        });
      }
    }

    if (errors.length === 0 && shift && resolvedBlockId) {
      const seatId = makeSeatId(resolvedBlockId, resolvedSeatNumber);
      const feeDueDate = parseDueDate(raw.rawDueDate);
      const examTarget = parseExamTarget(raw.rawExam);

      seenBatchPhones.add(phone);
      virtualStudents.push({
        id: `__import_${idx}`,
        name,
        phone,
        blockId: resolvedBlockId,
        seatNumber: resolvedSeatNumber,
        seatId,
        shift,
        monthlyFee,
        joinDate: today,
        feeDueDate,
        examTarget,
      });

      previewRows.push({
        rowNumber: raw.rowNumber,
        status: "valid",
        errors: [],
        autoAssignedSeat: autoAssigned,
        raw,
        resolved: {
          name,
          phone,
          shift,
          blockId: resolvedBlockId,
          seatNumber: resolvedSeatNumber,
          seatId,
          seatLabel: resolvedSeatLabel,
          monthlyFee,
          feeDueDate,
          joinDate: today,
          examTarget,
        },
      });
    } else {
      previewRows.push({
        rowNumber: raw.rowNumber,
        status: isDuplicate ? "duplicate" : "error",
        errors,
        autoAssignedSeat: false,
        raw,
      });
    }
  });

  const validStudents = previewRows
    .filter((r) => r.status === "valid" && r.resolved)
    .map((r) => r.resolved!);

  return {
    rows: previewRows,
    validCount: validStudents.length,
    errorCount: previewRows.filter((r) => r.status === "error").length,
    duplicateCount: previewRows.filter((r) => r.status === "duplicate").length,
    validStudents,
  };
}
