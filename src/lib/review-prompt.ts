// Pure helpers for student-scoped Google review prompt persistence.
// - Legacy global key ("seatsetu_review_dismissed" = "1") stays permanently hidden.
// - Clicking the review link or "I already reviewed" hides permanently per student/library.
// - Dismissing with (x) hides for 90 days per student/library, then may reappear.

export const LEGACY_REVIEW_DISMISSED_KEY = "seatsetu_review_dismissed";
export const REVIEW_DISMISS_DAYS = 90;
export const REVIEW_DISMISS_MS = REVIEW_DISMISS_DAYS * 24 * 60 * 60 * 1000;

/**
 * Deterministic short 64-bit hex hash (two independent 32-bit FNV-1a passes)
 * so localStorage keys are scoped per unique student portal token without
 * storing the raw token string verbatim in the key name.
 */
export function buildReviewStorageScope(token: string): string {
  const input = token.trim();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${part1}${part2}`;
}

export function getReviewDoneKey(token: string): string {
  return `seatsetu_review_done:${buildReviewStorageScope(token)}`;
}

export function getReviewDismissedAtKey(token: string): string {
  return `seatsetu_review_dismissed_at:${buildReviewStorageScope(token)}`;
}

export interface ReviewHiddenOptions {
  /**
   * Ignore the Phase 34 global legacy key (`seatsetu_review_dismissed`).
   * Used only for demo portals so a prior global dismiss never blocks demo QA,
   * while real (non-demo) student portals keep legacy permanent dismiss intact.
   */
  ignoreLegacyGlobal?: boolean;
}

export function isReviewHiddenLocally(
  token: string,
  now = Date.now(),
  options: ReviewHiddenOptions = {}
): boolean {
  try {
    if (
      !options.ignoreLegacyGlobal &&
      localStorage.getItem(LEGACY_REVIEW_DISMISSED_KEY) === "1"
    ) {
      return true;
    }
    if (localStorage.getItem(getReviewDoneKey(token)) === "1") {
      return true;
    }
    const rawTs = localStorage.getItem(getReviewDismissedAtKey(token));
    if (!rawTs) return false;
    const dismissedAt = Number(rawTs);
    if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) return false;
    return now - dismissedAt < REVIEW_DISMISS_MS;
  } catch {
    return false;
  }
}

export function clearReviewStateForTokens(tokens: string[]): void {
  try {
    const seen = new Set<string>();
    for (const raw of tokens) {
      const token = raw.trim();
      if (!token || seen.has(token)) continue;
      seen.add(token);
      localStorage.removeItem(getReviewDoneKey(token));
      localStorage.removeItem(getReviewDismissedAtKey(token));
    }
  } catch {
    // ignore storage errors
  }
}

export function markReviewDoneLocally(token: string): void {
  try {
    localStorage.setItem(getReviewDoneKey(token), "1");
  } catch {
    // ignore storage errors
  }
}

export function markReviewDismissedLocally(
  token: string,
  now = Date.now()
): void {
  try {
    localStorage.setItem(getReviewDismissedAtKey(token), String(now));
  } catch {
    // ignore storage errors
  }
}
