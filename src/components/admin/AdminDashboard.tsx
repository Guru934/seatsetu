"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import {
  IconAlert,
  IconCheck,
  IconLogOut,
  IconRefresh,
  IconSearch,
} from "@/components/Icons";
import {
  activateLibraryPlan,
  checkIsAdmin,
  computeExtendedTrialEnd,
  computeNextPeriodEnd,
  extendLibraryTrial,
  loadAdminDashboard,
} from "@/lib/admin";
import { getPlanDisplayName } from "@/lib/billing";
import { formatINR } from "@/lib/date";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { AdminDashboardData, AdminLibraryRow } from "@/lib/types";

type StatusFilter = "all" | "trial" | "active" | "expired";

type PendingAction =
  | { type: "monthly"; library: AdminLibraryRow }
  | { type: "yearly"; library: AdminLibraryRow }
  | { type: "trial7"; library: AdminLibraryRow };

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (!Number.isFinite(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function AdminDashboard() {
  const router = useRouter();
  const { t } = useLanguage();
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = useState(configured);
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null
  );
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchData = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setError(null);
    setLoading(true);
    try {
      const adminOk = await checkIsAdmin(supabase);
      setIsAdmin(adminOk);
      if (!adminOk) {
        setData(null);
        return;
      }
      const dashboard = await loadAdminDashboard(supabase);
      setData(dashboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.admin.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.admin.loadError]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!active) return;
      const session = sessionData.session;
      if (!session?.user) {
        router.replace("/login");
        return;
      }
      setUserEmail(session.user.email);
      fetchData();
    });

    const { data: authSub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        if (!session?.user) {
          setUserEmail(undefined);
          setIsAdmin(null);
          setData(null);
          router.replace("/login");
        }
      }
    );

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [router, fetchData]);

  const handleLogout = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace("/login");
  }, [router]);

  const filteredLibraries = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.libraries.filter((lib) => {
      if (statusFilter !== "all" && lib.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lib.name.toLowerCase().includes(q) ||
        lib.area.toLowerCase().includes(q) ||
        lib.city.toLowerCase().includes(q) ||
        lib.ownerName.toLowerCase().includes(q) ||
        lib.ownerPhone.includes(q)
      );
    });
  }, [data, search, statusFilter]);

  function getStatusBadge(row: AdminLibraryRow) {
    if (row.status === "active") {
      return (
        <span className="inline-flex rounded-full border border-emerald-200 bg-[#EFFAF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
          {getPlanDisplayName(row.plan, true)}
        </span>
      );
    }
    if (row.status === "trial") {
      return (
        <span className="inline-flex rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#134E4A]">
          {t.admin.badgeTrial}
        </span>
      );
    }
    return (
      <span className="inline-flex rounded-full border border-rose-200 bg-[#FDF0F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#881337]">
        {row.plan === "trial"
          ? t.admin.badgeTrialExpired
          : t.admin.badgePlanExpired(getPlanDisplayName(row.plan))}
      </span>
    );
  }

  async function handleConfirmAction() {
    if (!pendingAction) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setActionBusy(true);
    setFeedback(null);
    try {
      const { library, type } = pendingAction;
      if (type === "monthly" || type === "yearly") {
        const months = type === "yearly" ? 12 : 1;
        const nextIso = await activateLibraryPlan(supabase, library, months);
        setFeedback({
          type: "success",
          text: t.admin.toastActivated(
            library.name,
            type === "yearly" ? "SeatSetu (1y)" : "SeatSetu (1m)",
            formatShortDate(nextIso)
          ),
        });
      } else {
        const nextIso = await extendLibraryTrial(supabase, library, 7);
        setFeedback({
          type: "success",
          text: t.admin.toastExtended(library.name, formatShortDate(nextIso)),
        });
      }
      setPendingAction(null);
      await fetchData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : t.admin.toastError,
      });
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  }

  if (!configured) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] px-4 py-12 text-[#1C1917]">
        <div className="mx-auto max-w-md rounded-2xl border border-[#E7E2D9] bg-white p-6 text-center shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Logo />
            <LanguageToggle compact />
          </div>
          <IconAlert className="mx-auto h-8 w-8 text-[#B45309]" />
          <h1 className="mt-3 text-lg font-semibold">
            {t.admin.supabaseMissingTitle}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            {t.admin.supabaseMissingDesc}
          </p>
        </div>
      </div>
    );
  }

  if (loading && isAdmin === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-[#57534E]">
            {t.admin.loading}
          </p>
        </div>
      </div>
    );
  }

  if (isAdmin === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E7E2D9] bg-white p-6 text-center shadow-xs sm:p-8">
          <div className="mb-5 flex items-center justify-between gap-2">
            <Logo />
            <LanguageToggle compact />
          </div>
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF0F2] text-rose-700">
            <IconAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-semibold text-[#1C1917]">
            {t.admin.notAdminTitle}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            {userEmail
              ? t.admin.notAdminDescWithEmail(userEmail)
              : t.admin.notAdminDesc}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/app"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#D6CFC2] px-4 text-sm font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
            >
              {t.admin.openApp}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <IconLogOut className="h-4 w-4" />
              {t.common.logout}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  const confirmPreviewDate = pendingAction
    ? pendingAction.type === "trial7"
      ? formatShortDate(
          computeExtendedTrialEnd(
            pendingAction.library.trialEndsAt,
            7
          ).toISOString()
        )
      : formatShortDate(
          computeNextPeriodEnd(
            pendingAction.library.trialEndsAt,
            pendingAction.library.currentPeriodEnd,
            pendingAction.type === "yearly" ? 12 : 1
          ).toISOString()
        )
    : null;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      <header className="sticky top-0 z-20 border-b border-[#E7E2D9] bg-[#FAF7F2]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="shrink-0">
              <Logo compact />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-base font-semibold text-[#1C1917] sm:text-lg">
                  {t.admin.title}
                </h1>
                <span className="shrink-0 rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                  Gps Labs
                </span>
              </div>
              {userEmail && (
                <p className="truncate text-[11px] text-[#57534E]">
                  {userEmail}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LanguageToggle compact />
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#F4EFE6] disabled:opacity-60"
            >
              <IconRefresh
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">{t.admin.refresh}</span>
            </button>
            <Link
              href="/app"
              className="hidden min-h-[36px] items-center rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#F4EFE6] sm:inline-flex"
            >
              /app
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:border-rose-200 hover:bg-[#FDF0F2] hover:text-rose-700"
            >
              <IconLogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.common.logout}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-[#FDF0F2] p-4 text-sm text-[#881337]">
            <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
            <div>
              <p className="font-semibold">{t.admin.loadError}</p>
              <p className="text-xs">{error}</p>
            </div>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm ${
              feedback.type === "success"
                ? "border-emerald-200 bg-[#EFFAF5] text-[#065F46]"
                : "border-rose-200 bg-[#FDF0F2] text-[#881337]"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <IconCheck className="h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <IconAlert className="h-4 w-4 shrink-0 text-rose-700" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="shrink-0 text-xs underline opacity-80 hover:opacity-100"
            >
              {t.common.dismiss}
            </button>
          </div>
        )}

        {summary && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
              <p className="text-[11px] font-semibold text-[#57534E]">
                {t.admin.statTotalLibraries}
              </p>
              <p className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
                {summary.totalLibraries}
              </p>
            </div>
            <div className="rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-4">
              <p className="text-[11px] font-semibold text-[#134E4A]">
                {t.admin.statTrial}
              </p>
              <p className="font-display mt-1 text-2xl font-semibold text-[#115E59]">
                {summary.trialCount}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-[#EFFAF5] p-4">
              <p className="text-[11px] font-semibold text-[#065F46]">
                {t.admin.statPaid}
              </p>
              <p className="font-display mt-1 text-2xl font-semibold text-[#065F46]">
                {summary.activeCount}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-[#FDF0F2] p-4">
              <p className="text-[11px] font-semibold text-[#881337]">
                {t.admin.statExpired}
              </p>
              <p className="font-display mt-1 text-2xl font-semibold text-[#881337]">
                {summary.expiredCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
              <p className="text-[11px] font-semibold text-[#57534E]">
                {t.admin.statCollectedMonth}
              </p>
              <p className="font-display mt-1 text-xl font-semibold text-teal-800 sm:text-2xl">
                {formatINR(summary.collectedThisMonth)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
              <p className="text-[11px] font-semibold text-[#57534E]">
                {t.admin.statTotalStudents}
              </p>
              <p className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
                {summary.totalActiveStudents}
              </p>
            </div>
          </section>
        )}

        <section className="flex flex-col gap-3 rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.admin.searchPlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-[#FAF7F2] pl-9 pr-3 text-sm outline-none transition focus:border-teal-700 focus:bg-white focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: t.admin.filterAll },
                { id: "trial", label: t.admin.filterTrial },
                { id: "active", label: t.admin.filterPaid },
                { id: "expired", label: t.admin.filterExpired },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition ${
                  statusFilter === chip.id
                    ? "bg-teal-700 text-white"
                    : "border border-[#E7E2D9] bg-[#FAF7F2] text-[#44403C] hover:bg-[#F4EFE6]"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>

        {data && filteredLibraries.length === 0 && (
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-8 text-center text-sm text-[#57534E]">
            {t.admin.empty}
          </div>
        )}

        {filteredLibraries.length > 0 && (
          <div className="hidden overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-[#E7E2D9] bg-[#FAF7F2] text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                  <tr>
                    <th className="px-4 py-3">{t.admin.colLibrary}</th>
                    <th className="px-4 py-3">{t.admin.colOwner}</th>
                    <th className="px-4 py-3">{t.admin.colSignup}</th>
                    <th className="px-4 py-3">{t.admin.colPlan}</th>
                    <th className="px-4 py-3">{t.admin.colExpiry}</th>
                    <th className="px-4 py-3 text-right">
                      {t.admin.colStudentsSeats}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {t.admin.colCollected}
                    </th>
                    <th className="px-4 py-3">{t.admin.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E2D9]">
                  {filteredLibraries.map((lib) => (
                    <tr key={lib.id} className="transition hover:bg-[#FAF7F2]/70">
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-[#1C1917]">
                          {lib.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#57534E]">
                          {lib.area}, {lib.city}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-[#1C1917]">
                          {lib.ownerName || "—"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#57534E]">
                          {lib.ownerPhone || "—"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-[#44403C]">
                        {formatShortDate(lib.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        {getStatusBadge(lib)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <p className="font-medium text-[#1C1917]">
                          {lib.formattedExpiry ?? "—"}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] font-semibold ${
                            lib.status === "expired"
                              ? "text-[#881337]"
                              : lib.daysRemaining <= 3
                              ? "text-[#92400E]"
                              : "text-[#57534E]"
                          }`}
                        >
                          {lib.status === "expired"
                            ? t.admin.zeroDaysLeft
                            : t.common.daysLeft(lib.daysRemaining)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <p className="font-semibold text-[#1C1917]">
                          {lib.activeStudentsCount}
                        </p>
                        <p className="text-[11px] text-[#57534E]">
                          {lib.totalSeats} {t.common.seats}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <p className="font-semibold text-teal-800">
                          {formatINR(lib.collectedThisMonth)}
                        </p>
                        <p className="text-[11px] text-[#57534E]">
                          {t.admin.totalShort} {formatINR(lib.collectedTotal)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "monthly", library: lib })
                            }
                            className="min-h-[32px] rounded-lg border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 text-[11px] font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
                          >
                            +1m (₹499)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "yearly", library: lib })
                            }
                            className="min-h-[32px] rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white transition hover:bg-teal-800"
                          >
                            +1y (₹4990)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "trial7", library: lib })
                            }
                            className="min-h-[32px] rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-[11px] font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
                          >
                            Trial +7d
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {filteredLibraries.length > 0 && (
          <div className="space-y-3 md:hidden">
            {filteredLibraries.map((lib) => (
              <div
                key={lib.id}
                className="rounded-2xl border border-[#E7E2D9] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#1C1917]">
                      {lib.name}
                    </h2>
                    <p className="text-xs text-[#57534E]">
                      {lib.area}, {lib.city}
                    </p>
                  </div>
                  {getStatusBadge(lib)}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3 text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
                      {t.admin.colOwner}
                    </p>
                    <p className="mt-0.5 font-medium text-[#1C1917]">
                      {lib.ownerName || "—"}
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      {lib.ownerPhone || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
                      {t.admin.colExpiry}
                    </p>
                    <p className="mt-0.5 font-medium text-[#1C1917]">
                      {lib.formattedExpiry ?? "—"}
                    </p>
                    <p className="text-[11px] font-semibold text-[#57534E]">
                      {lib.status === "expired"
                        ? t.admin.zeroDaysLeft
                        : t.common.daysLeft(lib.daysRemaining)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
                      {t.admin.colStudentsSeats}
                    </p>
                    <p className="mt-0.5 font-semibold text-[#1C1917]">
                      {lib.activeStudentsCount} / {lib.totalSeats}{" "}
                      {t.common.seats}
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      {t.admin.signupPrefix} {formatShortDate(lib.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
                      {t.admin.colCollected}
                    </p>
                    <p className="mt-0.5 font-semibold text-teal-800">
                      {formatINR(lib.collectedThisMonth)} (
                      {t.admin.thisMonthShort})
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      {t.admin.totalShort}: {formatINR(lib.collectedTotal)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ type: "monthly", library: lib })
                    }
                    className="min-h-[40px] rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-2 text-[11px] font-semibold text-[#115E59]"
                  >
                    +1m (₹499)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ type: "yearly", library: lib })
                    }
                    className="min-h-[40px] rounded-xl bg-teal-700 px-2 text-[11px] font-semibold text-white"
                  >
                    +1y (₹4990)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ type: "trial7", library: lib })
                    }
                    className="min-h-[40px] rounded-xl border border-[#D6CFC2] bg-white px-2 text-[11px] font-semibold text-[#44403C]"
                  >
                    Trial +7d
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Modal
        open={Boolean(pendingAction)}
        onClose={() => {
          if (!actionBusy) setPendingAction(null);
        }}
        title={t.admin.confirmTitle}
        subtitle={pendingAction?.library.name}
        maxWidthClass="max-w-md"
      >
        {pendingAction && (
          <div className="space-y-4">
            <p className="text-sm text-[#44403C]">
              {pendingAction.type === "monthly" &&
                `Activate SeatSetu Monthly (₹499, +1 month) for ${pendingAction.library.name}?`}
              {pendingAction.type === "yearly" &&
                `Activate SeatSetu Yearly (₹4,990, +12 months) for ${pendingAction.library.name}?`}
              {pendingAction.type === "trial7" &&
                t.admin.confirmTrial7(pendingAction.library.name)}
            </p>

            <div className="rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3 text-xs text-[#134E4A]">
              <p>
                {t.admin.newExpiry}{" "}
                <strong className="font-semibold">{confirmPreviewDate}</strong>
              </p>
              {pendingAction.type !== "trial7" &&
                pendingAction.library.status === "trial" &&
                pendingAction.library.daysRemaining > 0 && (
                  <p className="mt-1">
                    {t.admin.trialCarryNote(pendingAction.library.daysRemaining)}
                  </p>
                )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setPendingAction(null)}
                className="min-h-[40px] rounded-xl border border-[#D6CFC2] px-4 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2] disabled:opacity-60"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmAction}
                className="min-h-[40px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {actionBusy ? t.admin.updating : t.admin.confirmUpdate}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
