import type { SupabaseClient } from "@supabase/supabase-js";
import { currentMonthPrefix } from "./date";
import { getSubscriptionSummary } from "./subscription";
import {
  AdminDashboardData,
  AdminLibraryRow,
  SubscriptionInfo,
  SubscriptionPlan,
} from "./types";

interface LibraryDbRow {
  id: string;
  name: string;
  area: string;
  city: string;
  owner_name: string | null;
  owner_phone: string;
  created_at: string;
}

interface SubscriptionDbRow {
  library_id: string;
  plan: SubscriptionPlan;
  trial_ends_at: string;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
}

interface StudentAggRow {
  library_id: string;
  status: string;
}

interface PaymentAggRow {
  library_id: string;
  amount: number;
  paid_on: string;
}

interface BlockAggRow {
  library_id: string;
  seat_count: number;
}

function addMonthsToDate(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();
  result.setDate(Math.min(originalDay, lastDay));
  return result;
}

/**
 * Computes new paid period end = greatest(now, trial_ends_at, current_period_end) + months.
 * Ensures remaining trial days are preserved and added to the paid period.
 */
export function computeNextPeriodEnd(
  trialEndsAt: string | null,
  currentPeriodEnd: string | null,
  months: number = 1,
  now: Date = new Date()
): Date {
  let maxMs = now.getTime();
  if (trialEndsAt) {
    const tMs = new Date(trialEndsAt).getTime();
    if (Number.isFinite(tMs) && tMs > maxMs) maxMs = tMs;
  }
  if (currentPeriodEnd) {
    const pMs = new Date(currentPeriodEnd).getTime();
    if (Number.isFinite(pMs) && pMs > maxMs) maxMs = pMs;
  }
  return addMonthsToDate(new Date(maxMs), months);
}

/**
 * Computes extended trial end = greatest(now, trial_ends_at) + days.
 */
export function computeExtendedTrialEnd(
  trialEndsAt: string | null,
  days: number = 7,
  now: Date = new Date()
): Date {
  let baseMs = now.getTime();
  if (trialEndsAt) {
    const tMs = new Date(trialEndsAt).getTime();
    if (Number.isFinite(tMs) && tMs > baseMs) baseMs = tMs;
  }
  return new Date(baseMs + days * 24 * 60 * 60 * 1000);
}

export async function checkIsAdmin(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) {
    return false;
  }
  return Boolean(data);
}

/**
 * Loads all libraries and aggregates stats in 5 parallel queries (no N+1).
 */
export async function loadAdminDashboard(
  supabase: SupabaseClient
): Promise<AdminDashboardData> {
  const [libsRes, subsRes, studentsRes, paymentsRes, blocksRes] =
    await Promise.all([
      supabase
        .from("libraries")
        .select("id, name, area, city, owner_name, owner_phone, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("subscriptions")
        .select(
          "library_id, plan, trial_ends_at, current_period_end, created_at, updated_at"
        ),
      supabase.from("students").select("library_id, status"),
      supabase.from("payments").select("library_id, amount, paid_on"),
      supabase.from("blocks").select("library_id, seat_count"),
    ]);

  if (libsRes.error) throw new Error(libsRes.error.message);
  if (subsRes.error) throw new Error(subsRes.error.message);
  if (studentsRes.error) throw new Error(studentsRes.error.message);
  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (blocksRes.error) throw new Error(blocksRes.error.message);

  const libs = (libsRes.data ?? []) as LibraryDbRow[];
  const subs = (subsRes.data ?? []) as SubscriptionDbRow[];
  const students = (studentsRes.data ?? []) as StudentAggRow[];
  const payments = (paymentsRes.data ?? []) as PaymentAggRow[];
  const blocks = (blocksRes.data ?? []) as BlockAggRow[];

  const subMap = new Map<string, SubscriptionInfo>();
  for (const s of subs) {
    subMap.set(s.library_id, {
      libraryId: s.library_id,
      plan: s.plan,
      trialEndsAt: s.trial_ends_at,
      currentPeriodEnd: s.current_period_end,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    });
  }

  const activeStudentsMap = new Map<string, number>();
  for (const st of students) {
    if (st.status === "active") {
      activeStudentsMap.set(
        st.library_id,
        (activeStudentsMap.get(st.library_id) ?? 0) + 1
      );
    }
  }

  const seatsMap = new Map<string, number>();
  for (const b of blocks) {
    seatsMap.set(
      b.library_id,
      (seatsMap.get(b.library_id) ?? 0) + Number(b.seat_count || 0)
    );
  }

  const monthPrefix = currentMonthPrefix();
  const monthCollectedMap = new Map<string, number>();
  const totalCollectedMap = new Map<string, number>();
  for (const p of payments) {
    const amt = Number(p.amount || 0);
    totalCollectedMap.set(
      p.library_id,
      (totalCollectedMap.get(p.library_id) ?? 0) + amt
    );
    if (p.paid_on && p.paid_on.startsWith(monthPrefix)) {
      monthCollectedMap.set(
        p.library_id,
        (monthCollectedMap.get(p.library_id) ?? 0) + amt
      );
    }
  }

  const now = new Date();
  let trialCount = 0;
  let activeCount = 0;
  let expiredCount = 0;
  let collectedThisMonth = 0;
  let totalActiveStudents = 0;

  const libraries: AdminLibraryRow[] = libs.map((lib) => {
    const sub = subMap.get(lib.id);
    const summary = getSubscriptionSummary(sub, now);

    if (summary.status === "trial") trialCount += 1;
    else if (summary.status === "active") activeCount += 1;
    else expiredCount += 1;

    const activeSt = activeStudentsMap.get(lib.id) ?? 0;
    const libMonthCol = monthCollectedMap.get(lib.id) ?? 0;
    const libTotalCol = totalCollectedMap.get(lib.id) ?? 0;

    totalActiveStudents += activeSt;
    collectedThisMonth += libMonthCol;

    return {
      id: lib.id,
      name: lib.name,
      area: lib.area,
      city: lib.city || "Patna",
      ownerName: lib.owner_name ?? "",
      ownerPhone: lib.owner_phone ?? "",
      createdAt: lib.created_at,
      plan: sub?.plan ?? "trial",
      status: summary.status,
      trialEndsAt: sub?.trialEndsAt ?? null,
      currentPeriodEnd: sub?.currentPeriodEnd ?? null,
      daysRemaining: summary.daysRemaining,
      formattedExpiry: summary.formattedExpiry,
      activeStudentsCount: activeSt,
      totalSeats: seatsMap.get(lib.id) ?? 0,
      collectedThisMonth: libMonthCol,
      collectedTotal: libTotalCol,
    };
  });

  return {
    summary: {
      totalLibraries: libraries.length,
      trialCount,
      activeCount,
      expiredCount,
      collectedThisMonth,
      totalActiveStudents,
    },
    libraries,
  };
}

export async function activateLibraryPlan(
  supabase: SupabaseClient,
  row: Pick<AdminLibraryRow, "id" | "trialEndsAt" | "currentPeriodEnd">,
  months: 1 | 12 = 1
): Promise<string> {
  const nextEnd = computeNextPeriodEnd(
    row.trialEndsAt,
    row.currentPeriodEnd,
    months
  );
  const nextEndIso = nextEnd.toISOString();

  const { data, error } = await supabase
    .from("subscriptions")
    .update({
      plan: "standard",
      current_period_end: nextEndIso,
    })
    .eq("library_id", row.id)
    .select("library_id");

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error(
      "Subscription row update nahi hui (shayad subscription row missing hai ya permission nahi hai)."
    );
  }
  return nextEndIso;
}

export async function extendLibraryTrial(
  supabase: SupabaseClient,
  row: Pick<AdminLibraryRow, "id" | "trialEndsAt">,
  days: number = 7
): Promise<string> {
  const nextTrial = computeExtendedTrialEnd(row.trialEndsAt, days);
  const nextTrialIso = nextTrial.toISOString();

  const { data, error } = await supabase
    .from("subscriptions")
    .update({
      plan: "trial",
      trial_ends_at: nextTrialIso,
    })
    .eq("library_id", row.id)
    .select("library_id");

  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error(
      "Subscription row update nahi hui (shayad subscription row missing hai ya permission nahi hai)."
    );
  }
  return nextTrialIso;
}
