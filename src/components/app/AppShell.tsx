"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DemoApp, DemoAppSupabaseHandlers } from "@/components/demo/DemoApp";
import { Logo } from "@/components/Logo";
import { IconAlert, IconArrowRight } from "@/components/Icons";
import {
  addWaitingEntry,
  createLibraryFromOnboarding,
  deleteStudent,
  loadLibraryState,
  OnboardingInput,
  recordPayment,
  removeWaitingEntry,
  saveSettings,
  upsertStudent,
} from "@/lib/db";
import { getSubscriptionSummary } from "@/lib/subscription";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { AppState, SubscriptionInfo } from "@/lib/types";
import { OnboardingWizard } from "./OnboardingWizard";
import { PaywallView } from "./PaywallView";
import { PlanPickerModal } from "./PlanPicker";
import { TrialBanner } from "./TrialBanner";

export function AppShell() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = useState(configured);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [libraryId, setLibraryId] = useState<string | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(
    null
  );
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscriptionSummary = useMemo(
    () => (subscription ? getSubscriptionSummary(subscription) : null),
    [subscription]
  );

  const loadForUser = useCallback(async (uid: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setError(null);
    setLoading(true);
    try {
      const loaded = await loadLibraryState(supabase, uid);
      if (loaded) {
        setLibraryId(loaded.libraryId);
        setState(loaded.state);
        setSubscription(loaded.subscription);
      } else {
        setLibraryId(null);
        setState(null);
        setSubscription(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Library data load nahi ho paya."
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

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const session = data.session;
      if (!session?.user) {
        router.replace("/login");
        return;
      }
      setUserId(session.user.id);
      setUserEmail(session.user.email);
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
        throw new Error("Session expire ho gaya hai. Dobara login karein.");
      }
      const created = await createLibraryFromOnboarding(
        supabase,
        userId,
        input
      );
      setLibraryId(created.libraryId);
      setState(created.state);
      setSubscription(created.subscription);
    },
    [userId]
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
      onRecordPayment: (studentId, newDueDate, payment) =>
        recordPayment(supabase, libraryId, studentId, newDueDate, payment),
      onAddWaiting: (entry) => addWaitingEntry(supabase, libraryId, entry),
      onRemoveWaiting: (id) => removeWaitingEntry(supabase, libraryId, id),
    };
  }, [libraryId]);

  if (!configured) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mb-5 flex justify-center">
            <Logo />
          </div>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <IconAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Supabase abhi configured nahi hai
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Real cloud account ke liye{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              .env.local
            </code>{" "}
            me Supabase URL aur anon key add karein. Abhi ke liye interactive
            demo try karein!
          </p>
          <div className="mt-6 space-y-2.5">
            <Link
              href="/demo"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              Open Demo Mode
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              className="block w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Landing Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Aapki library load ho rahi hai...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <IconAlert className="mx-auto h-8 w-8 text-rose-600" />
          <h1 className="mt-3 text-base font-bold text-slate-900">
            Data load error
          </h1>
          <p className="mt-1 text-xs text-slate-600">{error}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => loadForUser(userId)}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!libraryId || !state) {
    return (
      <OnboardingWizard
        userEmail={userEmail}
        onLogout={handleLogout}
        onComplete={handleOnboardingComplete}
      />
    );
  }

  if (subscriptionSummary?.status === "expired") {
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
      {subscriptionSummary && subscriptionSummary.status === "trial" && (
        <TrialBanner
          summary={subscriptionSummary}
          onOpenPlanPicker={() => setPlanModalOpen(true)}
        />
      )}
      <DemoApp
        mode="supabase"
        initialState={state}
        userEmail={userEmail}
        onLogout={handleLogout}
        supabaseHandlers={supabaseHandlers}
        subscriptionPlan={subscription?.plan}
        subscriptionSummary={subscriptionSummary}
        onOpenPlanPicker={() => setPlanModalOpen(true)}
      />
      <PlanPickerModal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        libraryName={state.settings.libraryName}
        userEmail={userEmail}
        currentPlan={subscription?.plan}
        summary={subscriptionSummary}
      />
    </>
  );
}
