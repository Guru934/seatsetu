"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import {
  IconBarChart,
  IconCheck,
  IconDashboard,
  IconGrid,
  IconList,
  IconLogOut,
  IconRefresh,
  IconRupee,
  IconSettings,
  IconUsers,
} from "@/components/Icons";
import { addMonths, formatMonthLabel, todayISO } from "@/lib/date";
import { formatStudentSeatLabel, getShiftLabel } from "@/lib/seat-utils";
import { generateId, loadState, resetState, saveState } from "@/lib/store";
import { SubscriptionSummary } from "@/lib/subscription";
import {
  AppState,
  LibrarySettings,
  PaymentMethod,
  PaymentRecord,
  Shift,
  Student,
  SubscriptionPlan,
  WaitingEntry,
} from "@/lib/types";
import { DashboardView } from "./DashboardView";
import { FeesView } from "./FeesView";
import { ReportsView } from "./ReportsView";
import { SeatMapView } from "./SeatMapView";
import { SettingsView } from "./SettingsView";
import { StudentFormModal } from "./StudentFormModal";
import { StudentsView } from "./StudentsView";
import { WaitingListView } from "./WaitingListView";

type TabId =
  | "dashboard"
  | "seats"
  | "students"
  | "fees"
  | "waiting"
  | "reports"
  | "settings";

const NAV_ITEMS: {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dashboard", label: "Dashboard", shortLabel: "Home", icon: IconDashboard },
  { id: "seats", label: "Seat Map", shortLabel: "Seats", icon: IconGrid },
  { id: "students", label: "Students", shortLabel: "Students", icon: IconUsers },
  { id: "fees", label: "Fees", shortLabel: "Fees", icon: IconRupee },
  { id: "waiting", label: "Waiting List", shortLabel: "Wait", icon: IconList },
  { id: "reports", label: "Reports", shortLabel: "Report", icon: IconBarChart },
  { id: "settings", label: "Settings", shortLabel: "Settings", icon: IconSettings },
];

export interface DemoAppSupabaseHandlers {
  onSaveSettings: (
    next: LibrarySettings,
    prev: LibrarySettings
  ) => Promise<LibrarySettings>;
  onSaveStudent: (student: Student) => Promise<Student>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onRecordPayment: (
    studentId: string,
    newDueDate: string,
    payment: PaymentRecord
  ) => Promise<PaymentRecord>;
  onAddWaiting: (entry: WaitingEntry) => Promise<WaitingEntry>;
  onRemoveWaiting: (id: string) => Promise<void>;
}

export interface DemoAppProps {
  mode?: "demo" | "supabase";
  initialState?: AppState;
  userEmail?: string;
  onLogout?: () => void;
  supabaseHandlers?: DemoAppSupabaseHandlers;
  subscriptionPlan?: SubscriptionPlan;
  subscriptionSummary?: SubscriptionSummary | null;
  onOpenPlanPicker?: () => void;
}

export function DemoApp({
  mode = "demo",
  initialState,
  userEmail,
  onLogout,
  supabaseHandlers,
  subscriptionPlan,
  subscriptionSummary,
  onOpenPlanPicker,
}: DemoAppProps = {}) {
  const isLive = mode === "supabase";
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab") as TabId | null;
  const validTabs: TabId[] = [
    "dashboard",
    "seats",
    "students",
    "fees",
    "waiting",
    "reports",
    "settings",
  ];

  const [tab, setTab] = useState<TabId>(
    initialTabParam && validTabs.includes(initialTabParam)
      ? initialTabParam
      : "dashboard"
  );
  const [state, setState] = useState<AppState | null>(
    isLive && initialState ? initialState : null
  );
  const [toast, setToast] = useState<string | null>(null);

  // Student add/edit modal state
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [prefillStudent, setPrefillStudent] = useState<{
    name?: string;
    phone?: string;
    blockId?: string;
    seatNumber?: number;
    shift?: Shift;
    monthlyFee?: number;
    examTarget?: Student["examTarget"];
    notes?: string;
  } | null>(null);
  const [pendingWaitingId, setPendingWaitingId] = useState<string | null>(null);

  useEffect(() => {
    if (isLive) {
      if (initialState) setState(initialState);
      return;
    }
    setState(loadState());
  }, [isLive, initialState]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3000);
  }, []);

  function updateState(updater: (prev: AppState) => AppState) {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      if (!isLive) {
        saveState(next);
      }
      return next;
    });
  }

  function handleUpdateSettings(next: LibrarySettings, toastMessage?: string) {
    if (isLive && supabaseHandlers && state) {
      const prevSettings = state.settings;
      updateState((prev) => ({ ...prev, settings: next }));
      supabaseHandlers
        .onSaveSettings(next, prevSettings)
        .then((savedSettings) => {
          setState((prev) =>
            prev ? { ...prev, settings: savedSettings } : prev
          );
          if (toastMessage) showToast(toastMessage);
        })
        .catch((err) => {
          setState((prev) =>
            prev ? { ...prev, settings: prevSettings } : prev
          );
          showToast(
            err instanceof Error
              ? `Save error: ${err.message}`
              : "Settings save nahi ho payi."
          );
        });
      return;
    }
    updateState((prev) => ({ ...prev, settings: next }));
    if (toastMessage) showToast(toastMessage);
  }

  function handleSaveStudent(data: Omit<Student, "id">, existingId?: string) {
    const label = state
      ? formatStudentSeatLabel(state.settings, data.blockId, data.seatNumber)
      : `#${data.seatNumber}`;
    const shiftName = state
      ? getShiftLabel(state.settings, data.shift)
      : data.shift;
    const waitingToRemove = pendingWaitingId;

    if (isLive && supabaseHandlers) {
      const studentPayload: Student = {
        ...data,
        id: existingId ?? generateId("st"),
      };
      supabaseHandlers
        .onSaveStudent(studentPayload)
        .then(async (savedStudent) => {
          if (waitingToRemove) {
            try {
              await supabaseHandlers.onRemoveWaiting(waitingToRemove);
            } catch {
              // ignore waiting cleanup failure
            }
          }
          setState((prev) => {
            if (!prev) return prev;
            const students = existingId
              ? prev.students.map((s) =>
                  s.id === existingId ? savedStudent : s
                )
              : [...prev.students, savedStudent];
            const waitingList = waitingToRemove
              ? prev.waitingList.filter((w) => w.id !== waitingToRemove)
              : prev.waitingList;
            return { ...prev, students, waitingList };
          });
          if (existingId) {
            showToast(`${data.name} ki details update ho gayi.`);
          } else {
            showToast(
              `${data.name} ko Seat ${label} (${shiftName}) assign ho gayi.`
            );
          }
        })
        .catch((err) => {
          showToast(
            err instanceof Error
              ? `Student save error: ${err.message}`
              : "Student save nahi ho paya."
          );
        });

      setEditingStudent(null);
      setPrefillStudent(null);
      setPendingWaitingId(null);
      return;
    }

    updateState((prev) => {
      let students: Student[];
      if (existingId) {
        students = prev.students.map((s) =>
          s.id === existingId ? { ...data, id: existingId } : s
        );
      } else {
        students = [...prev.students, { ...data, id: generateId("st") }];
      }

      const waitingList = waitingToRemove
        ? prev.waitingList.filter((w) => w.id !== waitingToRemove)
        : prev.waitingList;

      return { ...prev, students, waitingList };
    });

    if (existingId) {
      showToast(`${data.name} ki details update ho gayi.`);
    } else {
      showToast(`${data.name} ko Seat ${label} (${shiftName}) assign ho gayi.`);
    }
    setEditingStudent(null);
    setPrefillStudent(null);
    setPendingWaitingId(null);
  }

  function handleDeleteStudent(student: Student) {
    const label = state
      ? formatStudentSeatLabel(
          state.settings,
          student.blockId,
          student.seatNumber
        )
      : `#${student.seatNumber}`;
    const shiftName = state
      ? getShiftLabel(state.settings, student.shift)
      : student.shift;

    const ok = window.confirm(
      `${student.name} (Seat ${label}, ${shiftName}) ko remove karna hai? Seat free ho jayegi.`
    );
    if (!ok) return;

    if (isLive && supabaseHandlers) {
      supabaseHandlers
        .onDeleteStudent(student.id)
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: prev.students.filter((s) => s.id !== student.id),
                  leftStudents: [
                    { ...student, leftDate: todayISO() },
                    ...(prev.leftStudents ?? []),
                  ],
                }
              : prev
          );
          showToast(`Seat ${label} ab free hai.`);
        })
        .catch((err) => {
          showToast(
            err instanceof Error
              ? `Delete error: ${err.message}`
              : "Student remove nahi ho paya."
          );
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== student.id),
      leftStudents: [
        { ...student, leftDate: todayISO() },
        ...(prev.leftStudents ?? []),
      ],
    }));
    showToast(`Seat ${label} ab free hai.`);
  }

  function handleMarkPaid(student: Student, method: PaymentMethod = "UPI") {
    const today = todayISO();
    const newDue = addMonths(student.feeDueDate, 1);
    const payment: PaymentRecord = {
      id: generateId("pay"),
      studentId: student.id,
      studentName: student.name,
      blockId: student.blockId,
      seatNumber: student.seatNumber,
      seatId: student.seatId,
      shift: student.shift,
      amount: student.monthlyFee,
      paidDate: today,
      monthLabel: formatMonthLabel(today),
      method,
    };

    if (isLive && supabaseHandlers) {
      supabaseHandlers
        .onRecordPayment(student.id, newDue, payment)
        .then((savedPayment) => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: prev.students.map((s) =>
                    s.id === student.id ? { ...s, feeDueDate: newDue } : s
                  ),
                  payments: [savedPayment, ...prev.payments],
                }
              : prev
          );
          showToast(`${student.name} ki fee (${method}) mark paid ho gayi!`);
        })
        .catch((err) => {
          showToast(
            err instanceof Error
              ? `Payment error: ${err.message}`
              : "Payment save nahi ho paya."
          );
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id ? { ...s, feeDueDate: newDue } : s
      ),
      payments: [payment, ...prev.payments],
    }));
    showToast(`${student.name} ki fee (${method}) mark paid ho gayi!`);
  }

  function handleAddWaiting(entry: Omit<WaitingEntry, "id">) {
    const payload: WaitingEntry = { ...entry, id: generateId("wl") };

    if (isLive && supabaseHandlers) {
      supabaseHandlers
        .onAddWaiting(payload)
        .then((saved) => {
          setState((prev) =>
            prev ? { ...prev, waitingList: [...prev.waitingList, saved] } : prev
          );
          showToast(`${entry.name} waiting list me add ho gaye.`);
        })
        .catch((err) => {
          showToast(
            err instanceof Error
              ? `Waiting error: ${err.message}`
              : "Waiting entry save nahi ho payi."
          );
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      waitingList: [...prev.waitingList, payload],
    }));
    showToast(`${entry.name} waiting list me add ho gaye.`);
  }

  function handleRemoveWaiting(id: string) {
    if (isLive && supabaseHandlers) {
      supabaseHandlers
        .onRemoveWaiting(id)
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  waitingList: prev.waitingList.filter((w) => w.id !== id),
                }
              : prev
          );
          showToast("Waiting list entry removed.");
        })
        .catch((err) => {
          showToast(
            err instanceof Error
              ? `Remove error: ${err.message}`
              : "Waiting entry remove nahi ho payi."
          );
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      waitingList: prev.waitingList.filter((w) => w.id !== id),
    }));
    showToast("Waiting list entry removed.");
  }

  function handleAssignWaitingToSeat(
    entry: WaitingEntry,
    blockId: string,
    seatNumber: number
  ) {
    setEditingStudent(null);
    setPendingWaitingId(entry.id);
    setPrefillStudent({
      name: entry.name,
      phone: entry.phone,
      shift: entry.preferredShift,
      blockId,
      seatNumber,
      monthlyFee: entry.budgetFee,
      examTarget: entry.examTarget,
      notes: entry.notes,
    });
    setStudentModalOpen(true);
  }

  function handleAssignNewToSeat(
    blockId: string,
    seatNumber: number,
    shift: Shift
  ) {
    setEditingStudent(null);
    setPendingWaitingId(null);
    setPrefillStudent({ blockId, seatNumber, shift });
    setStudentModalOpen(true);
  }

  function handleResetDemo() {
    const ok = window.confirm(
      "Demo data reset karein? Saare local changes (settings, seats, students) clear hokar default Patna library data wapas aa jayega."
    );
    if (!ok) return;
    setState(resetState());
    showToast("Demo data aur settings reset ho gaye.");
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Loading SeatSetu demo...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-100 px-5 py-4">
          <Link href="/">
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-100 p-3">
          <div className="rounded-xl bg-slate-50 p-3 text-xs">
            <p className="font-bold text-slate-800">
              {state.settings.libraryName}
            </p>
            <p className="mt-0.5 text-slate-500">
              {state.settings.area}
              {state.settings.city ? `, ${state.settings.city}` : ""}
            </p>
            <p className="mt-1.5 text-[11px] font-medium text-teal-700">
              {isLive
                ? `Cloud Sync${userEmail ? ` • ${userEmail}` : ""}`
                : "Demo Mode • Saved locally"}
            </p>
          </div>
          {isLive ? (
            onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700"
              >
                <IconLogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <IconRefresh className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-60">
        {/* Top Bar (Mobile & Desktop) */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <Link href="/">
              <Logo compact />
            </Link>
            <div className="leading-tight">
              <p className="text-sm font-bold text-slate-900">
                {isLive ? state.settings.libraryName : "SeatSetu Demo"}
              </p>
              <p className="text-[11px] text-slate-500">
                {state.settings.area}
                {state.settings.city ? `, ${state.settings.city}` : ""}
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            {isLive ? (
              <>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  Live Account
                </span>
                <span className="text-xs text-slate-500">
                  Saare changes aapke Supabase database me safe hain
                </span>
              </>
            ) : (
              <>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Interactive Demo
                </span>
                <span className="text-xs text-slate-500">
                  Saare changes aapke browser (localStorage) me save hote hain
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isLive ? (
              onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 lg:hidden"
                  title="Logout"
                >
                  <IconLogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 lg:hidden"
                title="Reset demo data"
              >
                <IconRefresh className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
            <Link
              href="/"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Landing Page
            </Link>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:pb-12 lg:pt-6">
          {tab === "dashboard" && (
            <DashboardView
              state={state}
              onNavigate={setTab}
              onMarkPaid={(st) => handleMarkPaid(st, "UPI")}
              onOpenAddStudent={() => {
                setEditingStudent(null);
                setPendingWaitingId(null);
                setPrefillStudent(null);
                setStudentModalOpen(true);
              }}
            />
          )}

          {tab === "seats" && (
            <SeatMapView
              state={state}
              onAssignNewToSeat={handleAssignNewToSeat}
              onAssignWaitingToSeat={handleAssignWaitingToSeat}
              onEditStudent={(st) => {
                setEditingStudent(st);
                setPrefillStudent(null);
                setPendingWaitingId(null);
                setStudentModalOpen(true);
              }}
              onDeleteStudent={handleDeleteStudent}
              onMarkPaid={(st) => handleMarkPaid(st, "UPI")}
              onOpenSettings={() => setTab("settings")}
            />
          )}

          {tab === "students" && (
            <StudentsView
              state={state}
              onAddStudent={() => {
                setEditingStudent(null);
                setPendingWaitingId(null);
                setPrefillStudent(null);
                setStudentModalOpen(true);
              }}
              onEditStudent={(st) => {
                setEditingStudent(st);
                setPrefillStudent(null);
                setPendingWaitingId(null);
                setStudentModalOpen(true);
              }}
              onDeleteStudent={handleDeleteStudent}
              onMarkPaid={(st) => handleMarkPaid(st, "UPI")}
            />
          )}

          {tab === "fees" && (
            <FeesView state={state} onMarkPaid={handleMarkPaid} />
          )}

          {tab === "waiting" && (
            <WaitingListView
              state={state}
              onAddWaiting={handleAddWaiting}
              onRemoveWaiting={handleRemoveWaiting}
              onAssignWaiting={handleAssignWaitingToSeat}
            />
          )}

          {tab === "reports" && <ReportsView state={state} />}

          {tab === "settings" && (
            <SettingsView
              state={state}
              onUpdateSettings={handleUpdateSettings}
              subscriptionPlan={subscriptionPlan}
              subscriptionSummary={subscriptionSummary}
              onOpenPlanPicker={onOpenPlanPicker}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-1 pb-safe backdrop-blur lg:hidden">
        <div className="grid grid-cols-7">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold transition ${
                  active ? "text-teal-700" : "text-slate-500"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Student Form Modal */}
      <StudentFormModal
        open={studentModalOpen}
        onClose={() => {
          setStudentModalOpen(false);
          setEditingStudent(null);
          setPrefillStudent(null);
          setPendingWaitingId(null);
        }}
        settings={state.settings}
        students={state.students}
        editingStudent={editingStudent}
        initialValues={prefillStudent}
        onSave={handleSaveStudent}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl lg:bottom-6">
          <IconCheck className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
