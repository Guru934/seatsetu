import {
  findRowForSeat,
  getExtraSeatMeta,
  getRowSeatNumbers,
  getSeatSectionLabel,
} from "./layout";
import { getSeatOccupancySummary, isSeatFreeForShift } from "./seat-occupancy";
import { getBlockSeatNumbers, makeSeatId } from "./seat-utils";
import {
  Block,
  ExamTarget,
  Gender,
  LibrarySettings,
  SeatOccupancyState,
  Shift,
  Student,
  WaitingEntry,
} from "./types";

export interface AutoAssignCriteria {
  shift: Shift;
  gender?: Gender;
  examTarget?: ExamTarget;
  notes?: string;
  excludeStudentId?: string;
}

export type SuggestionReasonCode =
  | "gap_fill"
  | "completely_free_full"
  | "section_girls"
  | "section_boys"
  | "same_gender_neighbors"
  | "same_exam_nearby"
  | "pref_match"
  | "gender_comfort_safe"
  | "extra_seat";

export type SuggestionWarningCode =
  | "section_girls_mismatch"
  | "section_boys_mismatch"
  | "gender_isolated_row";

export interface SeatSuggestion {
  blockId: string;
  blockName: string;
  seatNumber: number;
  seatId: string;
  displayLabel: string;
  rowName: string | null;
  sectionLabel: string | null;
  occupancyState: SeatOccupancyState;
  freeShifts: Shift[];
  score: number;
  reasons: { code: SuggestionReasonCode; detail?: string }[];
  warnings: { code: SuggestionWarningCode; detail?: string }[];
  isGapFill: boolean;
  isGenderSectionMismatch: boolean;
  isGenderComfortable: boolean;
}

function normalizeLabel(label: string | null | undefined): string {
  return (label ?? "").trim().toLowerCase();
}

export function classifySectionGender(
  sectionLabel: string | null | undefined
): "female" | "male" | null {
  const norm = normalizeLabel(sectionLabel);
  if (!norm) return null;
  if (
    norm.includes("girl") ||
    norm.includes("female") ||
    norm.includes("ladies") ||
    norm.includes("mahila") ||
    norm.includes("ladki")
  ) {
    return "female";
  }
  if (
    norm.includes("boy") ||
    norm.includes("male") ||
    norm.includes("gents") ||
    norm.includes("ladke") ||
    norm.includes("ladka")
  ) {
    return "male";
  }
  return null;
}

const PREF_KEYWORDS = ["ac", "quiet", "window", "corner", "wall", "cabin", "silent"];

function extractRequestedPrefs(notes: string | undefined): string[] {
  const norm = normalizeLabel(notes);
  if (!norm) return [];
  return PREF_KEYWORDS.filter((kw) => norm.includes(kw));
}

function getRowNeighborStudents(
  block: Block,
  seatNumber: number,
  students: Student[]
): Student[] {
  const row = findRowForSeat(block, seatNumber);
  if (row) {
    const nums = new Set(getRowSeatNumbers(row));
    return students.filter(
      (s) => s.blockId === block.id && s.seatNumber !== seatNumber && nums.has(s.seatNumber)
    );
  }
  // For extra seats, compare against other extra seats if present
  const extraMeta = getExtraSeatMeta(block, seatNumber);
  if (extraMeta) {
    const extraNums = new Set((block.extraSeats ?? []).map((e) => e.seatNumber));
    return students.filter(
      (s) =>
        s.blockId === block.id &&
        s.seatNumber !== seatNumber &&
        extraNums.has(s.seatNumber)
    );
  }
  // Legacy flat grid: compare within ±2 nearby seat numbers
  return students.filter(
    (s) =>
      s.blockId === block.id &&
      s.seatNumber !== seatNumber &&
      Math.abs(s.seatNumber - seatNumber) <= 3
  );
}

/**
 * Checks section-gender mismatch and gender-comfort warnings for a manual seat choice.
 * Returns warnings to show the owner (never forces / never blocks owner's decision).
 */
export function getSeatAssignmentWarnings(
  block: Block,
  seatNumber: number,
  criteria: Pick<AutoAssignCriteria, "gender" | "excludeStudentId">,
  students: Student[]
): { code: SuggestionWarningCode; detail?: string }[] {
  const warnings: { code: SuggestionWarningCode; detail?: string }[] = [];
  const gender = criteria.gender;
  if (!gender || gender === "other") return warnings;

  const sectionLabel = getSeatSectionLabel(block, seatNumber);
  const sectionGender = classifySectionGender(sectionLabel);

  if (sectionGender === "female" && gender === "male") {
    warnings.push({ code: "section_girls_mismatch", detail: sectionLabel ?? "Girls" });
  } else if (sectionGender === "male" && gender === "female") {
    warnings.push({ code: "section_boys_mismatch", detail: sectionLabel ?? "Boys" });
  }

  const filtered = criteria.excludeStudentId
    ? students.filter((s) => s.id !== criteria.excludeStudentId)
    : students;
  const neighbors = getRowNeighborStudents(block, seatNumber, filtered);
  const oppositeGenderCount = neighbors.filter(
    (n) => n.gender && n.gender !== "other" && n.gender !== gender
  ).length;
  const sameGenderCount = neighbors.filter((n) => n.gender === gender).length;

  // Avoid isolating a female student in a row where all known neighbors are male (and >=2)
  if (gender === "female" && sameGenderCount === 0 && oppositeGenderCount >= 2) {
    warnings.push({ code: "gender_isolated_row" });
  }

  return warnings;
}

/**
 * Ranks all available seats for the given criteria with transparent reasons.
 * Priority rules:
 *  (a) Gender section match — never auto-suggest mismatched Girls/Boys section.
 *  (b) Half-booked gap filling — prefer half-booked seat with matching free shift
 *      so completely free seats remain available for Full Day students.
 *  (c) Gender comfort — avoid leaving a female student alone among male neighbors;
 *      prefer same-gender neighbors. Skipped when gender is unknown.
 *  (d) Same exam/course proximity + AC/Quiet/Window/Corner/Wall label preference.
 */
export function suggestSeats(
  criteria: AutoAssignCriteria,
  settings: LibrarySettings,
  students: Student[]
): SeatSuggestion[] {
  const filteredStudents = criteria.excludeStudentId
    ? students.filter((s) => s.id !== criteria.excludeStudentId)
    : students;
  const requestedPrefs = extractRequestedPrefs(criteria.notes);
  const knownGender =
    criteria.gender === "male" || criteria.gender === "female"
      ? criteria.gender
      : null;

  const suggestions: SeatSuggestion[] = [];

  for (const block of settings.blocks) {
    const orderedSeats = getBlockSeatNumbers(block);
    for (const seatNumber of orderedSeats) {
      const summary = getSeatOccupancySummary(
        block,
        seatNumber,
        settings,
        filteredStudents
      );
      if (summary.isDisabled) continue;
      if (!isSeatFreeForShift(summary, criteria.shift)) continue;

      const row = findRowForSeat(block, seatNumber);
      const extraMeta = getExtraSeatMeta(block, seatNumber);
      const sectionLabel = getSeatSectionLabel(block, seatNumber);
      const sectionGender = classifySectionGender(sectionLabel);

      // (a) Section gender mismatch: NEVER auto-suggest wrong section
      const isGenderSectionMismatch =
        (knownGender === "male" && sectionGender === "female") ||
        (knownGender === "female" && sectionGender === "male");
      if (isGenderSectionMismatch) {
        continue;
      }

      let score = 0;
      const reasons: { code: SuggestionReasonCode; detail?: string }[] = [];
      const warnings: { code: SuggestionWarningCode; detail?: string }[] = [];

      // (a) Positive section label match
      if (knownGender === "female" && sectionGender === "female") {
        score += 120;
        reasons.push({ code: "section_girls", detail: sectionLabel ?? "Girls" });
      } else if (knownGender === "male" && sectionGender === "male") {
        score += 110;
        reasons.push({ code: "section_boys", detail: sectionLabel ?? "Boys" });
      } else if (!knownGender && sectionGender) {
        // Unknown gender: avoid putting into dedicated gender sections first
        score -= 40;
      }

      // (b) Gap filling for partial shifts
      const isGapFill =
        criteria.shift !== "full_day" && summary.occupancyState === "half";
      if (isGapFill) {
        score += 80;
        reasons.push({ code: "gap_fill" });
      } else if (criteria.shift === "full_day" && summary.isFullDayFree) {
        score += 30;
        reasons.push({ code: "completely_free_full" });
      }

      // (c) Gender comfort
      let isGenderComfortable = true;
      if (knownGender) {
        const neighbors = getRowNeighborStudents(block, seatNumber, filteredStudents);
        const sameGenderNeighbors = neighbors.filter(
          (n) => n.gender === knownGender
        ).length;
        const oppositeGenderNeighbors = neighbors.filter(
          (n) =>
            n.gender &&
            n.gender !== "other" &&
            n.gender !== knownGender
        ).length;

        if (sameGenderNeighbors > 0) {
          score += Math.min(45, sameGenderNeighbors * 15);
          reasons.push({
            code: "same_gender_neighbors",
            detail: String(sameGenderNeighbors),
          });
        }

        if (
          knownGender === "female" &&
          sameGenderNeighbors === 0 &&
          oppositeGenderNeighbors >= 2
        ) {
          // Strongly penalize isolating a female student in a predominantly male row
          score -= 100;
          isGenderComfortable = false;
          warnings.push({ code: "gender_isolated_row" });
        } else if (
          knownGender === "female" &&
          (sameGenderNeighbors > 0 || oppositeGenderNeighbors === 0) &&
          !sectionGender
        ) {
          if (sameGenderNeighbors === 0 && oppositeGenderNeighbors === 0 && neighbors.length === 0) {
            score += 5;
          }
        }
      }

      // (d) Same exam/course proximity (skip unspecified / "Other")
      if (criteria.examTarget && criteria.examTarget !== "Other") {
        const neighbors = getRowNeighborStudents(block, seatNumber, filteredStudents);
        const sameExam = neighbors.filter(
          (n) => n.examTarget === criteria.examTarget
        ).length;
        if (sameExam > 0) {
          score += Math.min(24, sameExam * 8);
          reasons.push({ code: "same_exam_nearby", detail: criteria.examTarget });
        }
      }

      // (d) Preference match (AC / Quiet / Window / Corner / Wall)
      if (requestedPrefs.length > 0) {
        const seatMetaText = [
          block.name,
          row?.name ?? "",
          sectionLabel ?? "",
          extraMeta?.label ?? "",
          extraMeta?.sectionLabel ?? "",
        ]
          .join(" ")
          .toLowerCase();

        const matchedPref = requestedPrefs.find((kw) => seatMetaText.includes(kw));
        if (matchedPref) {
          score += 35;
          reasons.push({
            code: "pref_match",
            detail: matchedPref.toUpperCase(),
          });
        }
      }

      // Slight preference to regular seats over extra seats unless extra matches pref
      if (extraMeta) {
        score -= requestedPrefs.some((kw) =>
          ["corner", "wall", "window"].includes(kw)
        )
          ? 0
          : 5;
        if (extraMeta.label) {
          reasons.push({ code: "extra_seat", detail: extraMeta.label });
        }
      }

      // Tie-breaker: lower seat number first for predictable numbering
      score += Math.max(0, 10 - seatNumber * 0.001);

      suggestions.push({
        blockId: block.id,
        blockName: block.name,
        seatNumber,
        seatId: makeSeatId(block.id, seatNumber),
        displayLabel: summary.displayLabel,
        rowName: row?.name ?? (extraMeta ? extraMeta.label ?? "Extra" : null),
        sectionLabel,
        occupancyState: summary.occupancyState,
        freeShifts: summary.freeShifts,
        score,
        reasons,
        warnings,
        isGapFill,
        isGenderSectionMismatch: false,
        isGenderComfortable,
      });
    }
  }

  return suggestions.sort((a, b) => b.score - a.score);
}

export function getBestSeatSuggestion(
  criteria: AutoAssignCriteria,
  settings: LibrarySettings,
  students: Student[]
): SeatSuggestion | null {
  const list = suggestSeats(criteria, settings, students);
  return list[0] ?? null;
}

/**
 * Finds the best smart waiting-list match across currently available seats.
 * Shift + gender aware for Dashboard suggestion card.
 */
export function getBestWaitingMatch(
  waitingList: WaitingEntry[],
  settings: LibrarySettings,
  students: Student[]
): { entry: WaitingEntry; suggestion: SeatSuggestion } | null {
  if (waitingList.length === 0) return null;

  let best: { entry: WaitingEntry; suggestion: SeatSuggestion } | null = null;
  for (const entry of waitingList) {
    const suggestion = getBestSeatSuggestion(
      {
        shift: entry.preferredShift,
        gender: entry.gender,
        examTarget: entry.examTarget,
        notes: entry.notes,
      },
      settings,
      students
    );
    if (!suggestion) continue;
    if (!best || suggestion.score > best.suggestion.score) {
      best = { entry, suggestion };
    }
  }
  return best;
}

/**
 * Detects an existing active student with the same 10-digit mobile number.
 */
export function findDuplicateStudentByPhone(
  students: Student[],
  phone: string,
  excludeStudentId?: string
): Student | null {
  const clean = phone.replace(/\D/g, "").slice(-10);
  if (clean.length < 10) return null;
  return (
    students.find(
      (s) =>
        s.id !== excludeStudentId &&
        s.phone.replace(/\D/g, "").slice(-10) === clean
    ) ?? null
  );
}
