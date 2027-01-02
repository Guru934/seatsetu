export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function addMonths(iso: string, months: number): string {
  const dt = parseISODate(iso);
  const originalDay = dt.getDate();
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + months);
  const lastDayOfMonth = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  dt.setDate(Math.min(originalDay, lastDayOfMonth));
  return toISODate(dt);
}

/**
 * Signed difference in calendar days from today to `iso`.
 * Negative = overdue, 0 = due today, positive = days remaining.
 */
export function daysUntil(iso: string): number {
  const today = parseISODate(todayISO());
  const target = parseISODate(iso);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((target.getTime() - today.getTime()) / msPerDay);
}

function normalizeShortMonth(label: string): string {
  return label.replace(/\bSept\b/g, "Sep");
}

export function formatDateShort(iso: string): string {
  const dt = parseISODate(iso);
  return normalizeShortMonth(
    dt.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  );
}

/** Formats YYYY-MM-DD as DD/MM/YYYY for Indian date inputs and displays. */
export function formatDateDMY(iso: string | undefined | null): string {
  if (!isValidISODate(iso)) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function formatDateFull(iso: string): string {
  const dt = parseISODate(iso);
  return normalizeShortMonth(
    dt.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  );
}

export function formatMonthLabel(iso: string): string {
  const dt = parseISODate(iso);
  return normalizeShortMonth(
    dt.toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    })
  );
}

export function currentMonthPrefix(): string {
  return todayISO().slice(0, 7); // YYYY-MM
}

export function isValidISODate(value: string | undefined | null): value is string {
  if (!value || typeof value !== "string") return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Computes the next monthly cycle due date based on a student's admission
 * (join) date. If `feeDueDate` is already a valid ISO date, returns it as-is.
 */
export function resolveMonthlyDueDate(
  joinDate: string | undefined,
  feeDueDate: string | undefined
): string {
  if (isValidISODate(feeDueDate)) return feeDueDate;
  const baseJoin = isValidISODate(joinDate) ? joinDate : todayISO();
  const today = todayISO();
  let candidate = addMonths(baseJoin, 1);
  // Advance monthly cycle while candidate is strictly before today?
  // Keep one step past admission if already in the future or within current cycle.
  let guard = 0;
  while (candidate < today && guard < 120) {
    const next = addMonths(baseJoin, guard + 2);
    if (next > today) {
      return next;
    }
    candidate = next;
    guard += 1;
  }
  return candidate;
}

export function formatMonthHeading(monthPrefix: string): string {
  const [yStr, mStr] = monthPrefix.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthPrefix;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDueBadge(iso: string, lang: "en" | "hinglish" = "en"): string {
  const d = daysUntil(iso);
  if (lang === "hinglish") {
    if (d < -1) return `${Math.abs(d)} din overdue`;
    if (d === -1) return "1 din overdue";
    if (d === 0) return "Aaj due";
    if (d === 1) return "Kal due";
    return `${d} din baaki`;
  }
  if (d < -1) return `${Math.abs(d)} days overdue`;
  if (d === -1) return "1 day overdue";
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  return `${d} days left`;
}
