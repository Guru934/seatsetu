"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DemoApp, DemoAppSupabaseHandlers } from "@/components/demo/DemoApp";
import { StudentImportPanel } from "@/components/demo/StudentImportPanel";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert, IconArrowRight } from "@/components/Icons";
import {
  addExpense,
  addWaitingEntry,
  bulkInsertStudents,
  createLibraryFromOnboarding,
  deleteExpense,
  deleteJoinRequest,
  deleteStudent,
  inviteStaffMember,
  loadAccessibleLibraries,
  loadAttendance,
  loadJoinRequests,
  loadLibraryStateById,
  OnboardingInput,
  recordManualCheckIn,
  recordManualCheckOut,
  recordPayment,
  removeStaffMember,
  removeWaitingEntry,
  resetStudentPortalToken,
  saveSettings,
  updateExpense,
  updateJoinRequestStatus,
  updatePaymentClaimStatus,
  updateStaffMember,
  updateStudentClaimsDisabled,
  updateStudentDiscount,
  upsertStudent,
} from "@/lib/db";
import { buildActorFromRole } from "@/lib/permissions";
import { getSubscriptionSummary } from "@/lib/subscription";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  AccessibleLibrarySummary,
  AppState,
  CurrentActor,
  LibraryAccessRole,
  StaffMember,
  SubscriptionInfo,
} from "@/lib/types";
import { OnboardingWizard } from "./OnboardingWizard";
import { PaywallView } from "./PaywallView";
import { PlanPickerModal } from "./PlanPicker";
import { TrialBanner } from "./TrialBanner";

export function AppShell() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = useState(configured);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [userFullName, setUserFullName] = useState<string | undefined>(undefined);
  const [userLibraryName, setUserLibraryName] = useState<string | undefined>(undefined);
  const [accessibleLibraries, setAccessibleLibraries] = useState<
    AccessibleLibrarySummary[]
  >([]);
  const [hasDisabledStaff, setHasDisabledStaff] = useState(false);
  const [libraryId, setLibraryId] = useState<string | null>(null);
  const [role, setRole] = useState<LibraryAccessRole>("owner");
  const [staffRecord, setStaffRecord] = useState<StaffMember | undefined>(
    undefined
  );
  const [state, setState] = useState<AppState | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(
    null
  );
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [showOnboardingImport, setShowOnboardingImport] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscriptionSummary = useMemo(
    () => (subscription ? getSubscriptionSummary(subscription) : null),
    [subscription]
  );

  const currentActor = useMemo<CurrentActor>(
    () =>
      buildActorFromRole(role, {
        userId: userId ?? undefined,
        name:
          role === "owner"
            ? state?.settings.ownerName ||
              userFullName ||
              userEmail?.split("@")[0] ||
              "Owner"
            : staffRecord?.name ||
              userFullName ||
              userEmail?.split("@")[0] ||
              "Staff",
        email: userEmail,
        staff: staffRecord,
      }),
    [role, userId, state?.settings.ownerName, userFullName, userEmail, staffRecord]
  );

  const loadSelectedLibrary = useCallback(
    async (entry: AccessibleLibrarySummary) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const loaded = await loadLibraryStateById(
        supabase,
        entry.id,
        entry.role,
        entry.staffRecord
      );
      if (loaded) {
        setLibraryId(loaded.libraryId);
        setRole(loaded.role);
        setStaffRecord(loaded.staffRecord);
        setState(loaded.state);
        setSubscription(loaded.subscription);
        try {
          window.localStorage.setItem("seatsetu_active_library_id", entry.id);
        } catch {
          // ignore
        }
      } else {
        setLibraryId(null);
        setState(null);
        setSubscription(null);
      }
    },
    []
  );

  const loadForUser = useCallback(
    async (uid: string) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      setError(null);
      setLoading(true);
      try {
        const { libraries, hasDisabledStaffRecord } =
          await loadAccessibleLibraries(supabase, uid);
        setAccessibleLibraries(libraries);
        setHasDisabledStaff(hasDisabledStaffRecord);

        if (libraries.length === 0) {
          setLibraryId(null);
          setState(null);
          setSubscription(null);
          return;
        }

        let preferredId: string | null = null;
        try {
          preferredId = window.localStorage.getItem(
            "seatsetu_active_library_id"
          );
        } catch {
          preferredId = null;
        }
        const target =
          libraries.find((l) => l.id === preferredId) ?? libraries[0];
        await loadSelectedLibrary(target);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t.appShell.loadErrorTitle
        );
      } finally {
        setLoading(false);
      }
    },
    [t.appShell.loadErrorTitle, loadSelectedLibrary]
  );

  const handleSwitchLibrary = useCallback(
    async (nextLibraryId: string) => {
      const target = accessibleLibraries.find((l) => l.id === nextLibraryId);
      if (!target || target.id === libraryId) return;
      setError(null);
      setLoading(true);
      try {
        await loadSelectedLibrary(target);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t.appShell.loadErrorTitle
        );
      } finally {
        setLoading(false);
      }
    },
    [accessibleLibraries, libraryId, loadSelectedLibrary, t.appShell.loadErrorTitle]
  );

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const session = data.session;
      if (!session?.user) {
        router.replace("/login");
        return;
      }
      setUserId(session.user.id);
      setUserEmail(session.user.email);
      const meta = (session.user.user_metadata ?? {}) as Record<string, unknown>;
      setUserFullName(
        typeof meta.full_name === "string" && meta.full_name.trim()
          ? meta.full_name.trim()
          : undefined
      );
      setUserLibraryName(
        typeof meta.library_name === "string" && meta.library_name.trim()
          ? meta.library_name.trim()
          : undefined
      );
      loadForUser(session.user.id);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        if (!session?.user) {
          setUserId(null);
          setUserEmail(undefined);
          setLibraryId(null);
          setState(null);
          setSubscription(null);
          router.replace("/login");
        }
      }
    );

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [router, loadForUser]);

  const handleLogout = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace("/login");
  }, [router]);

  const handleOnboardingComplete = useCallback(
    async (input: OnboardingInput) => {
      const supabase = getSupabaseClient();
      if (!supabase || !userId) {
        throw new Error(t.appShell.sessionExpired);
      }
      const created = await createLibraryFromOnboarding(
        supabase,
        userId,
        input
      );
      setLibraryId(created.libraryId);
      setRole("owner");
      setStaffRecord(undefined);
      setAccessibleLibraries((prev) => [
        ...prev,
        {
          id: created.libraryId,
          name: created.state.settings.libraryName,
          area: created.state.settings.area,
          city: created.state.settings.city ?? "Patna",
          role: "owner",
        },
      ]);
      setState(created.state);
      setSubscription(created.subscription);
      setShowOnboardingImport(true);
    },
    [userId, t.appShell.sessionExpired]
  );

  const supabaseHandlers = useMemo<DemoAppSupabaseHandlers | undefined>(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !libraryId) return undefined;

    return {
      onSaveSettings: (next, prev) =>
        saveSettings(supabase, libraryId, next, prev),
      onSaveStudent: (student) => upsertStudent(supabase, libraryId, student),
      onDeleteStudent: (studentId) =>
        deleteStudent(supabase, libraryId, studentId),
      onRecordPayment: (studentId, newDueDate, payment, cycleUpdate) =>
        recordPayment(
          supabase,
          libraryId,
          studentId,
          newDueDate,
          payment,
          cycleUpdate
        ),
      onUpdateDiscount: (studentId, update) =>
        updateStudentDiscount(supabase, libraryId, studentId, update),
      onUpdateClaimStatus: (claimId, status, opts) =>
        updatePaymentClaimStatus(supabase, libraryId, claimId, status, opts),
      onToggleClaimsDisabled: (studentId, disabled) =>
        updateStudentClaimsDisabled(supabase, libraryId, studentId, disabled),
      onBulkImportStudents: (students) =>
        bulkInsertStudents(supabase, libraryId, students),
      onAddWaiting: (entry) => addWaitingEntry(supabase, libraryId, entry),
      onRemoveWaiting: (id) => removeWaitingEntry(supabase, libraryId, id),
      onUpdateJoinRequestStatus: (requestId, status, decidedStudentId) =>
        updateJoinRequestStatus(
          supabase,
          libraryId,
          requestId,
          status,
          decidedStudentId
        ),
      onDeleteJoinRequest: (requestId) =>
        deleteJoinRequest(supabase, libraryId, requestId),
      onCheckIn: (studentId, attendanceDate, source) =>
        recordManualCheckIn(supabase, libraryId, studentId, attendanceDate, source),
      onCheckOut: (attendanceId) =>
        recordManualCheckOut(supabase, libraryId, attendanceId),
      onResetPortalToken: (studentId) =>
        resetStudentPortalToken(supabase, libraryId, studentId),
      onAddStaff: (input) =>
        userId
          ? inviteStaffMember(supabase, libraryId, userId, input)
          : Promise.reject(new Error(t.appShell.sessionExpired)),
      onSendStaffInviteEmail: async (staffId) => {
        const sessionRes = await supabase.auth.getSession();
        const accessToken = sessionRes.data.session?.access_token;
        if (!accessToken) {
          return { ok: false, error: t.appShell.sessionExpired };
        }
        const res = await fetch("/api/staff/invite", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ libraryId, staffId }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: data.error || "Could not send invite email",
          };
        }
        return { ok: true };
      },
      onRefreshLive: async () => {
        const [joinRequests, attendance] = await Promise.all([
          loadJoinRequests(supabase, libraryId),
          loadAttendance(supabase, libraryId),
        ]);
        return { joinRequests, attendance };
      },
      onUpdateStaff: (staffId, patch) =>
        updateStaffMember(supabase, libraryId, staffId, patch),
      onRemoveStaff: (staffId) =>
        removeStaffMember(supabase, libraryId, staffId),
      onAddExpense: (expense) => addExpense(supabase, libraryId, expense),
      onUpdateExpense: (expense) => updateExpense(supabase, libraryId, expense),
      onDeleteExpense: (expenseId) =>
        deleteExpense(supabase, libraryId, expenseId),
    };
  }, [libraryId, userId, t.appShell.sessionExpired]);

  if (!configured) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] px-4 py-12 text-[#1C1917]">
        <div className="mx-auto max-w-md rounded-2xl border border-[#E7E2D9] bg-white p-6 text-center shadow-xs sm:p-8">
          <div className="mb-5 flex items-center justify-between gap-2">
            <Logo />
            <LanguageToggle compact />
          </div>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF6E4] text-[#B45309]">
            <IconAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-[#1C1917]">
            {t.appShell.supabaseMissingTitle}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            {t.appShell.supabaseMissingDesc}
          </p>
          <div className="mt-6 space-y-2.5">
            <Link
              href="/demo"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {t.auth.openDemo}
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[#D6CFC2] px-4 text-sm font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
            >
              {t.auth.backHome}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-[#57534E]">
            {t.appShell.loadingLibrary}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <IconAlert className="mx-auto h-8 w-8 text-rose-700" />
          <h1 className="mt-3 text-base font-semibold text-[#1C1917]">
            {t.appShell.loadErrorTitle}
          </h1>
          <p className="mt-1 text-xs text-[#57534E]">{error}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => loadForUser(userId)}
              className="min-h-[40px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {t.common.retry}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] rounded-xl border border-[#D6CFC2] px-4 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {t.common.logout}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!libraryId || !state) {
    if (hasDisabledStaff) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
            <IconAlert className="mx-auto h-8 w-8 text-rose-700" />
            <h1 className="mt-3 text-base font-semibold text-[#1C1917]">
              {t.staff.disabledAccountTitle}
            </h1>
            <p className="mt-2 text-xs text-[#57534E]">
              {t.staff.disabledAccountDesc}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[40px] rounded-xl border border-[#D6CFC2] px-4 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
              >
                {t.common.logout}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <OnboardingWizard
        userEmail={userEmail}
        initialOwnerName={userFullName}
        initialLibraryName={userLibraryName}
        onLogout={handleLogout}
        onComplete={handleOnboardingComplete}
      />
    );
  }

  if (showOnboardingImport && libraryId && state) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] px-4 py-8 text-[#1C1917]">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="flex items-center justify-between">
            <Logo compact />
            <LanguageToggle compact />
          </div>
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                  {lang === "hinglish"
                    ? "Step 2 / 2 (Optional)"
                    : "Step 2 of 2 (Optional)"}
                </p>
                <h1 className="font-display mt-1 text-xl font-semibold text-[#1C1917] sm:text-2xl">
                  {lang === "hinglish"
                    ? "Purane students import karein?"
                    : "Import existing students?"}
                </h1>
                <p className="mt-1 text-xs text-[#57534E]">
                  {lang === "hinglish"
                    ? "Agar aapke paas pehle se 50–100 students ka data hai toh ek saath import karein — ya abhi skip karke baad me karein."
                    : "Already have 50–100 students? Import them in one shot now, or skip and do it later from Students/Settings."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOnboardingImport(false)}
                className="min-h-[36px] rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
              >
                {lang === "hinglish" ? "Skip karein" : "Skip for now"}
              </button>
            </div>
            <StudentImportPanel
              settings={state.settings}
              existingStudents={state.students}
              isDemo={false}
              cancelLabel={
                lang === "hinglish" ? "Skip karein" : "Skip for now"
              }
              onCancel={() => setShowOnboardingImport(false)}
              onImport={async (students) => {
                const supabase = getSupabaseClient();
                if (!supabase) return;
                const saved = await bulkInsertStudents(
                  supabase,
                  libraryId,
                  students
                );
                setState((prev) =>
                  prev ? { ...prev, students: [...saved, ...prev.students] } : prev
                );
                setShowOnboardingImport(false);
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (subscriptionSummary?.status === "expired") {
    if (role === "staff") {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4">
          <div className="w-full max-w-md rounded-2xl border border-[#F3DFB6] bg-white p-6 text-center shadow-xs">
            <IconAlert className="mx-auto h-8 w-8 text-[#B45309]" />
            <h1 className="mt-3 text-base font-semibold text-[#1C1917]">
              {t.staff.expiredStaffTitle}
            </h1>
            <p className="mt-2 text-xs text-[#57534E]">
              {t.staff.expiredStaffDesc}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[40px] rounded-xl border border-[#D6CFC2] px-4 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
              >
                {t.common.logout}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <PaywallView
        libraryName={state.settings.libraryName}
        userEmail={userEmail}
        summary={subscriptionSummary}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <>
      {role === "owner" &&
        subscriptionSummary &&
        subscriptionSummary.status === "trial" && (
          <TrialBanner
            summary={subscriptionSummary}
            onOpenPlanPicker={() => setPlanModalOpen(true)}
          />
        )}
      <DemoApp
        mode="supabase"
        libraryId={libraryId}
        initialState={state}
        userEmail={userEmail}
        actor={currentActor}
        accessibleLibraries={accessibleLibraries}
        onSwitchLibrary={handleSwitchLibrary}
        onLogout={handleLogout}
        supabaseHandlers={supabaseHandlers}
        subscriptionPlan={subscription?.plan}
        subscriptionSummary={subscriptionSummary}
        onOpenPlanPicker={
          role === "owner" ? () => setPlanModalOpen(true) : undefined
        }
      />
      {role === "owner" && (
        <PlanPickerModal
          open={planModalOpen}
          onClose={() => setPlanModalOpen(false)}
          libraryName={state.settings.libraryName}
          userEmail={userEmail}
          currentPlan={subscription?.plan}
          summary={subscriptionSummary}
        />
      )}
    </>
  );
}
