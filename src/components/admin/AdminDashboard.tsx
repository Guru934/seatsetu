"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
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
import { formatINR } from "@/lib/date";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { AdminDashboardData, AdminLibraryRow } from "@/lib/types";

type StatusFilter = "all" | "trial" | "active" | "expired";

type PendingAction =
  | { type: "basic"; library: AdminLibraryRow }
  | { type: "pro"; library: AdminLibraryRow }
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

function getStatusBadge(row: AdminLibraryRow) {
  if (row.status === "active") {
    return (
      <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
        {row.plan === "pro" ? "Pro • Active" : "Basic • Active"}
      </span>
    );
  }
  if (row.status === "trial") {
    return (
      <span className="inline-flex rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
        Trial
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
      {row.plan === "trial" ? "Trial Expired" : `${row.plan} Expired`}
    </span>
  );
}

export function AdminDashboard() {
  const router = useRouter();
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
      setError(
        err instanceof Error
          ? err.message
          : "Admin data load nahi ho paya."
      );
    } finally {
      setLoading(false);
    }
  }, []);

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

  async function handleConfirmAction() {
    if (!pendingAction) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setActionBusy(true);
    setFeedback(null);
    try {
      const { library, type } = pendingAction;
      if (type === "basic" || type === "pro") {
        const nextIso = await activateLibraryPlan(supabase, library, type);
        setFeedback({
          type: "success",
          text: `${library.name} par ${type === "pro" ? "Pro" : "Basic"} plan activate ho gaya (${formatShortDate(nextIso)} tak).`,
        });
      } else {
        const nextIso = await extendLibraryTrial(supabase, library, 7);
        setFeedback({
          type: "success",
          text: `${library.name} ka trial +7 din badh gaya (${formatShortDate(nextIso)} tak).`,
        });
      }
      setPendingAction(null);
      await fetchData();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Update nahi ho paya. Kripya dobara try karein.",
      });
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  }

  if (!configured) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mb-4 flex justify-center">
            <Logo />
          </div>
          <IconAlert className="mx-auto h-8 w-8 text-amber-600" />
          <h1 className="mt-3 text-lg font-bold">
            Supabase abhi configured nahi hai
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Admin dashboard ke liye Supabase URL aur anon key configure karein.
          </p>
        </div>
      </div>
    );
  }

  if (loading && isAdmin === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Admin dashboard load ho raha hai...
          </p>
        </div>
      </div>
    );
  }

  if (isAdmin === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mb-5 flex justify-center">
            <Logo />
          </div>
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <IconAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Ye page sirf admin ke liye hai
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {userEmail ? (
              <>
                Aap abhi <strong className="text-slate-900">{userEmail}</strong>{" "}
                se logged in hain, jo admin list me nahi hai.
              </>
            ) : (
              "Is account ko admin access nahi hai."
            )}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/app"
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Apna App Kholein
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <IconLogOut className="h-4 w-4" />
              Logout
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
            pendingAction.library.currentPeriodEnd
          ).toISOString()
        )
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Logo compact />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  SeatSetu Admin
                </h1>
                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                  Gps Labs
                </span>
              </div>
              {userEmail && (
                <p className="text-[11px] text-slate-500">{userEmail}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <IconRefresh
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <Link
              href="/app"
              className="hidden rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              /app
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <IconLogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Data load error</p>
              <p className="text-xs">{error}</p>
            </div>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <IconCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <IconAlert className="h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Summary Cards */}
        {summary && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">
                Kul Libraries
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {summary.totalLibraries}
              </p>
            </div>
            <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-teal-800">
                Trial par
              </p>
              <p className="mt-1 text-2xl font-extrabold text-teal-900">
                {summary.trialCount}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-emerald-800">
                Paid Active
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-900">
                {summary.activeCount}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-rose-800">
                Expired
              </p>
              <p className="mt-1 text-2xl font-extrabold text-rose-900">
                {summary.expiredCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">
                Is Mahine Collected
              </p>
              <p className="mt-1 text-xl font-extrabold text-teal-700 sm:text-2xl">
                {formatINR(summary.collectedThisMonth)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">
                Kul Students
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {summary.totalActiveStudents}
              </p>
            </div>
          </section>
        )}

        {/* Search & Filter */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Library naam, area, city ya owner phone..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "Sab" },
                { id: "trial", label: "Trial" },
                { id: "active", label: "Paid" },
                { id: "expired", label: "Expired" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  statusFilter === chip.id
                    ? "bg-teal-700 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>

        {/* Empty State */}
        {data && filteredLibraries.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Koi library match nahi hui.
          </div>
        )}

        {/* Desktop Table */}
        {filteredLibraries.length > 0 && (
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Library</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Signup</th>
                    <th className="px-4 py-3">Plan & Status</th>
                    <th className="px-4 py-3">Expiry / Din</th>
                    <th className="px-4 py-3 text-right">Students / Seats</th>
                    <th className="px-4 py-3 text-right">Collected</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLibraries.map((lib) => (
                    <tr key={lib.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-bold text-slate-900">{lib.name}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {lib.area}, {lib.city}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-800">
                          {lib.ownerName || "—"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {lib.ownerPhone || "—"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-slate-600">
                        {formatShortDate(lib.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        {getStatusBadge(lib)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-800">
                          {lib.formattedExpiry ?? "—"}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] font-semibold ${
                            lib.status === "expired"
                              ? "text-rose-600"
                              : lib.daysRemaining <= 3
                                ? "text-amber-600"
                                : "text-slate-500"
                          }`}
                        >
                          {lib.status === "expired"
                            ? "0 din bache"
                            : `${lib.daysRemaining} din bache`}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <p className="font-bold text-slate-900">
                          {lib.activeStudentsCount}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {lib.totalSeats} seats
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <p className="font-bold text-teal-700">
                          {formatINR(lib.collectedThisMonth)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Kul {formatINR(lib.collectedTotal)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "basic", library: lib })
                            }
                            className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 transition hover:bg-teal-100"
                          >
                            Basic +1m
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "pro", library: lib })
                            }
                            className="rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-teal-800"
                          >
                            Pro +1m
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ type: "trial7", library: lib })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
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

        {/* Mobile Cards */}
        {filteredLibraries.length > 0 && (
          <div className="space-y-3 md:hidden">
            {filteredLibraries.map((lib) => (
              <div
                key={lib.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {lib.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {lib.area}, {lib.city}
                    </p>
                  </div>
                  {getStatusBadge(lib)}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Owner
                    </p>
                    <p className="font-medium text-slate-800">
                      {lib.ownerName || "—"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {lib.ownerPhone || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Expiry
                    </p>
                    <p className="font-medium text-slate-800">
                      {lib.formattedExpiry ?? "—"}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500">
                      {lib.status === "expired"
                        ? "0 din bache"
                        : `${lib.daysRemaining} din bache`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Students / Seats
                    </p>
                    <p className="font-bold text-slate-900">
                      {lib.activeStudentsCount} / {lib.totalSeats} seats
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Signup: {formatShortDate(lib.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Collected
                    </p>
                    <p className="font-bold text-teal-700">
                      {formatINR(lib.collectedThisMonth)} (is mahine)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Kul: {formatINR(lib.collectedTotal)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ type: "basic", library: lib })
                    }
                    className="rounded-xl border border-teal-200 bg-teal-50 px-2 py-2 text-[11px] font-bold text-teal-800"
                  >
                    Basic +1m
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ type: "pro", library: lib })
                    }
                    className="rounded-xl bg-teal-700 px-2 py-2 text-[11px] font-bold text-white"
                  >
                    Pro +1m
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({ type: "trial7", library: lib })
                    }
                    className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700"
                  >
                    Trial +7d
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Confirm Action Modal */}
      <Modal
        open={Boolean(pendingAction)}
        onClose={() => {
          if (!actionBusy) setPendingAction(null);
        }}
        title="Action confirm karein"
        subtitle={pendingAction?.library.name}
        maxWidthClass="max-w-md"
      >
        {pendingAction && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              {pendingAction.type === "basic" && (
                <>
                  <strong>{pendingAction.library.name}</strong> par{" "}
                  <strong>Basic plan (1 mahina)</strong> activate karna hai?
                </>
              )}
              {pendingAction.type === "pro" && (
                <>
                  <strong>{pendingAction.library.name}</strong> par{" "}
                  <strong>Pro plan (1 mahina)</strong> activate karna hai?
                </>
              )}
              {pendingAction.type === "trial7" && (
                <>
                  <strong>{pendingAction.library.name}</strong> ka free trial{" "}
                  <strong>+7 din</strong> extend karna hai?
                </>
              )}
            </p>

            <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
              <p>
                Nayi expiry date: <strong>{confirmPreviewDate}</strong>
              </p>
              {pendingAction.type !== "trial7" &&
                pendingAction.library.status === "trial" &&
                pendingAction.library.daysRemaining > 0 && (
                  <p className="mt-1">
                    Trial ke bache{" "}
                    <strong>{pendingAction.library.daysRemaining} din</strong>{" "}
                    paid period me add kar diye gaye hain.
                  </p>
                )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setPendingAction(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmAction}
                className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {actionBusy ? "Updating..." : "Confirm & Update"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
