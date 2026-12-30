import {
  SuggestionReasonCode,
  SuggestionWarningCode,
} from "./auto-assign";
import { TranslationDict } from "./i18n";

export function formatSuggestionReason(
  t: TranslationDict,
  reason: { code: SuggestionReasonCode; detail?: string }
): string {
  switch (reason.code) {
    case "gap_fill":
      return t.autoAssign.reasonGapFill;
    case "completely_free_full":
      return t.autoAssign.reasonFullFree;
    case "section_girls":
      return t.autoAssign.reasonSectionGirls(reason.detail ?? "Girls");
    case "section_boys":
      return t.autoAssign.reasonSectionBoys(reason.detail ?? "Boys");
    case "same_gender_neighbors":
      return t.autoAssign.reasonSameGender(reason.detail ?? "1");
    case "same_exam_nearby":
      return t.autoAssign.reasonSameExam(reason.detail ?? "");
    case "pref_match":
      return t.autoAssign.reasonPrefMatch(reason.detail ?? "");
    case "extra_seat":
      return t.autoAssign.reasonExtraSeat(reason.detail ?? "Extra");
    case "gender_comfort_safe":
    default:
      return t.autoAssign.suggestedBadge;
  }
}

export function formatSuggestionWarning(
  t: TranslationDict,
  warning: { code: SuggestionWarningCode; detail?: string }
): string {
  switch (warning.code) {
    case "section_girls_mismatch":
      return t.autoAssign.warnGirlsMismatch(warning.detail ?? "Girls");
    case "section_boys_mismatch":
      return t.autoAssign.warnBoysMismatch(warning.detail ?? "Boys");
    case "gender_isolated_row":
      return t.autoAssign.warnIsolatedRow;
  }
}
