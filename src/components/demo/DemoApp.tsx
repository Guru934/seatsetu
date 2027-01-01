"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { HelpHint } from "@/components/HelpHint";
import { Logo } from "@/components/Logo";
import { SupportCard } from "@/components/SupportCard";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import {
  IconBarChart,
  IconCheck,
  IconChevronRight,
  IconClock,
  IconDashboard,
  IconGrid,
  IconHelpCircle,
  IconHome,
  IconInbox,
  IconList,
  IconLogOut,
  IconMore,
  IconRefresh,
  IconRupee,
  IconSettings,
  IconSparkle,
  IconUsers,
  IconWhatsApp,
} from "@/components/Icons";
import {
  buildPortalLinkWhatsAppUrl,
  evaluateShiftTimingFlag,
  generatePortalToken,
  getISTDateISO,
  getPortalUrl,
} from "@/lib/attendance";
import { addMonths, formatMonthLabel, todayISO } from "@/lib/date";
import {
  computePaymentCycleUpdate,
  generateNextReceiptNo,
  getEffectiveClaimStatus,
  getStudentBalanceSummary,
} from "@/lib/payments";
import {
  buildActorFromRole,
  hasPermission,
  isOwnerActor,
  STAFF_PERMISSION_KEYS,
} from "@/lib/permissions";
import {
  formatLocation,
  formatStudentSeatLabel,
  getShiftLabel,
} from "@/lib/seat-utils";
import { generateId, isDemoDirty, loadState, resetState, saveState } from "@/lib/store";
import { SubscriptionSummary } from "@/lib/subscription";
import {
  AccessibleLibrarySummary,
  AppState,
  AttendanceRecord,
  CurrentActor,
  ExpenseRecord,
  JoinRequest,
  JoinRequestStatus,
  LibrarySettings,
  PaymentClaim,
  PaymentMethod,
  PaymentRecord,
  Shift,
  StaffMember,
  StaffPermissions,
  Student,
  SubscriptionPlan,
  WaitingEntry,
} from "@/lib/types";
import { AttendanceView } from "./AttendanceView";
import { DashboardView } from "./DashboardView";
import { EnquiryView } from "./EnquiryView";
import { FeesView } from "./FeesView";
import { JoinRequestsView } from "./JoinRequestsView";
import { ReportsView } from "./ReportsView";
import { SeatMapView } from "./SeatMapView";
import { SettingsView } from "./SettingsView";
import { StudentFormModal } from "./StudentFormModal";
import { StudentImportModal } from "./StudentImportModal";
import { StudentsView } from "./StudentsView";
import { PlanPicker } from "@/components/app/PlanPicker";

type TabId =
  | "dashboard"
  | "seats"
  | "students"
  | "attendance"
  | "fees"
  | "waiting"
  | "requests"
  | "reports"
  | "settings";

const PRIMARY_MOBILE_TABS: TabId[] = ["dashboard", "seats", "students", "fees"];
const MORE_SHEET_TABS: TabId[] = ["attendance", "requests", "waiting", "reports", "settings"];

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
    payment: PaymentRecord,
    cycleUpdate?: {
      paidTowardsDue: number;
      discountAmount: number;
      discountReason?: string;
    }
  ) => Promise<PaymentRecord>;
  onUpdateDiscount?: (
    studentId: string,
    update: {
      dueDate: string;
      paidTowardsDue: number;
      discountAmount: number;
      discountReason?: string;
    }
  ) => Promise<void>;
  onUpdateClaimStatus?: (
    claimId: string,
    status: "approved" | "rejected",
    opts?: { paymentId?: string; rejectReason?: string }
  ) => Promise<void>;
  onToggleClaimsDisabled?: (
    studentId: string,
    disabled: boolean
  ) => Promise<void>;
  onBulkImportStudents?: (students: Student[]) => Promise<Student[]>;
  onAddWaiting: (entry: WaitingEntry) => Promise<WaitingEntry>;
  onRemoveWaiting: (id: string) => Promise<void>;
  onUpdateJoinRequestStatus?: (
    requestId: string,
    status: JoinRequestStatus,
    decidedStudentId?: string
  ) => Promise<void>;
  onDeleteJoinRequest?: (requestId: string) => Promise<void>;
  onCheckIn?: (
    studentId: string,
    attendanceDate: string,
    source: "manual" | "kiosk"
  ) => Promise<AttendanceRecord>;
  onCheckOut?: (attendanceId: string) => Promise<AttendanceRecord>;
  onResetPortalToken?: (studentId: string) => Promise<string>;
  onAddStaff?: (input: {
    name: string;
    email: string;
    permissions: StaffPermissions;
  }) => Promise<StaffMember>;
  onSendStaffInviteEmail?: (
    staffId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onRefreshLive?: () => Promise<{
    joinRequests: JoinRequest[];
    attendance: AttendanceRecord[];
  }>;
  onUpdateStaff?: (
    staffId: string,
    patch: { permissions?: StaffPermissions; status?: "active" | "disabled" }
  ) => Promise<StaffMember>;
  onRemoveStaff?: (staffId: string) => Promise<void>;
  onAddExpense?: (expense: Omit<ExpenseRecord, "id">) => Promise<ExpenseRecord>;
  onUpdateExpense?: (expense: ExpenseRecord) => Promise<ExpenseRecord>;
  onDeleteExpense?: (expenseId: string) => Promise<void>;
}

export interface DemoAppProps {
  mode?: "demo" | "supabase";
  libraryId?: string;
  initialState?: AppState;
  userEmail?: string;
  actor?: CurrentActor;
  accessibleLibraries?: AccessibleLibrarySummary[];
  onSwitchLibrary?: (libraryId: string) => void;
  onLogout?: () => void;
  supabaseHandlers?: DemoAppSupabaseHandlers;
  subscriptionPlan?: SubscriptionPlan;
  subscriptionSummary?: SubscriptionSummary | null;
  onOpenPlanPicker?: () => void;
}

export function DemoApp({
  mode = "demo",
  libraryId,
  initialState,
  userEmail,
  actor,
  accessibleLibraries,
  onSwitchLibrary,
  onLogout,
  supabaseHandlers,
  subscriptionPlan,
  subscriptionSummary,
  onOpenPlanPicker,
}: DemoAppProps = {}) {
  const isLive = mode === "supabase";
  const { t, lang } = useLanguage();
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab") as TabId | null;
  const validTabs: TabId[] = [
    "dashboard",
    "seats",
    "students",
    "attendance",
    "fees",
    "waiting",
    "requests",
    "reports",
    "settings",
  ];

  const navItems: {
    id: TabId;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "dashboard", label: t.nav.dashboard, shortLabel: t.nav.dashboardShort, icon: IconDashboard },
    { id: "seats", label: t.nav.seats, shortLabel: t.nav.seatsShort, icon: IconGrid },
    { id: "students", label: t.nav.students, shortLabel: t.nav.studentsShort, icon: IconUsers },
    { id: "attendance", label: t.nav.attendance, shortLabel: t.nav.attendanceShort, icon: IconClock },
    { id: "fees", label: t.nav.fees, shortLabel: t.nav.feesShort, icon: IconRupee },
    { id: "requests", label: t.nav.joinRequests, shortLabel: t.nav.joinRequestsShort, icon: IconInbox },
    { id: "waiting", label: t.nav.waiting, shortLabel: t.nav.waitingShort, icon: IconList },
    { id: "reports", label: t.nav.reports, shortLabel: t.nav.reportsShort, icon: IconBarChart },
    { id: "settings", label: t.nav.settings, shortLabel: t.nav.settingsShort, icon: IconSettings },
  ];

  const [tab, setTab] = useState<TabId>(
    initialTabParam && validTabs.includes(initialTabParam)
      ? initialTabParam
      : "dashboard"
  );
  const [highlightFeeStudentId, setHighlightFeeStudentId] = useState<string | null>(null);
  const clearHighlightFeeStudent = useCallback(() => {
    setHighlightFeeStudentId(null);
  }, []);
  const [moreOpen, setMoreOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [demoPlanOpen, setDemoPlanOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [demoDirty, setDemoDirty] = useState(false);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);
  const [state, setState] = useState<AppState | null>(
    isLive && initialState ? initialState : null
  );
  const [toast, setToast] = useState<string | null>(null);
  const [demoViewAs, setDemoViewAs] = useState<string>("owner");

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [prefillStudent, setPrefillStudent] = useState<{
    name?: string;
    phone?: string;
    blockId?: string;
    seatNumber?: number;
    shift?: Shift;
    monthlyFee?: number;
    examTarget?: Student["examTarget"];
    gender?: Student["gender"];
    notes?: string;
  } | null>(null);
  const [pendingWaitingId, setPendingWaitingId] = useState<string | null>(null);
  const [newStudentPortalPrompt, setNewStudentPortalPrompt] =
    useState<Student | null>(null);

  useEffect(() => {
    if (isLive) {
      if (initialState) setState(initialState);
      return;
    }
    setState(loadState());
    setDemoDirty(isDemoDirty());
  }, [isLive, initialState]);

  // Live lightweight polling (30s) for new join requests & attendance check-ins
  useEffect(() => {
    if (!isLive || !supabaseHandlers?.onRefreshLive) return;
    let active = true;
    const refreshLive = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      supabaseHandlers
        .onRefreshLive?.()
        .then((fresh) => {
          if (!active || !fresh) return;
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  joinRequests: fresh.joinRequests,
                  attendance: fresh.attendance,
                }
              : prev
          );
        })
        .catch(() => {
          // Non-critical background refresh failure
        });
    };
    const interval = window.setInterval(refreshLive, 30_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshLive();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isLive, supabaseHandlers]);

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
        setDemoDirty(true);
      }
      return next;
    });
  }

  function handleUpdateSettings(next: LibrarySettings, toastMessage?: string) {
    if (isLive && supabaseHandlers && state) {
      const prevSettings = state.settings;
      const nextNotice = next.noticeText?.trim() || "";
      const prevNotice = prevSettings.noticeText?.trim() || "";
      const noticePublished =
        Boolean(nextNotice) &&
        (nextNotice !== prevNotice ||
          next.noticeUpdatedAt !== prevSettings.noticeUpdatedAt);

      updateState((prev) => ({ ...prev, settings: next }));
      supabaseHandlers
        .onSaveSettings(next, prevSettings)
        .then((savedSettings) => {
          setState((prev) =>
            prev ? { ...prev, settings: savedSettings } : prev
          );
          if (toastMessage) showToast(toastMessage);
          if (noticePublished && libraryId) {
            import("@/lib/supabase")
              .then(({ getSupabaseClient }) => getSupabaseClient()?.auth.getSession())
              .then((sessionRes) => {
                const accessToken = sessionRes?.data?.session?.access_token;
                if (!accessToken) return;
                return fetch("/api/notifications/notice", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`,
                  },
                  body: JSON.stringify({ libraryId }),
                });
              })
              .catch(() => {
                // Best-effort push broadcast; notice itself is already saved
              });
          }
        })
        .catch((err) => {
          setState((prev) =>
            prev ? { ...prev, settings: prevSettings } : prev
          );
          showToast(
            err instanceof Error ? err.message : t.admin.toastError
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
        portalToken: data.portalToken || generatePortalToken(),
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
          showToast(
            existingId
              ? t.appShell.studentUpdated(data.name)
              : t.appShell.studentAssigned(data.name, label, shiftName)
          );
          if (!existingId && savedStudent.portalToken) {
            setNewStudentPortalPrompt(savedStudent);
          }
        })
        .catch((err) => {
          showToast(
            err instanceof Error ? err.message : t.admin.toastError
          );
        });

      setEditingStudent(null);
      setPrefillStudent(null);
      setPendingWaitingId(null);
      return;
    }

    const demoStudent: Student = existingId
      ? { ...data, id: existingId }
      : {
          ...data,
          id: generateId("st"),
          portalToken: data.portalToken?.startsWith("demo-token-")
            ? data.portalToken
            : `demo-token-${generatePortalToken().slice(0, 12)}`,
        };

    updateState((prev) => {
      const students = existingId
        ? prev.students.map((s) => (s.id === existingId ? demoStudent : s))
        : [...prev.students, demoStudent];

      const waitingList = waitingToRemove
        ? prev.waitingList.filter((w) => w.id !== waitingToRemove)
        : prev.waitingList;

      return { ...prev, students, waitingList };
    });

    showToast(
      existingId
        ? t.appShell.studentUpdated(data.name)
        : t.appShell.studentAssigned(data.name, label, shiftName)
    );
    if (!existingId && demoStudent.portalToken) {
      setNewStudentPortalPrompt(demoStudent);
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
      t.appShell.deleteStudentConfirm(student.name, label, shiftName)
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
          showToast(t.appShell.seatNowFree(label));
        })
        .catch((err) => {
          showToast(
            err instanceof Error ? err.message : t.admin.toastError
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
    showToast(t.appShell.seatNowFree(label));
  }

  const handleApproveClaimPaymentCollector = {
    collectedByName: !isLive
      ? demoViewAs === "owner"
        ? state?.settings.ownerName || "Owner"
        : state?.staff?.find((s) => s.id === demoViewAs)?.name || "Staff"
      : actor?.name || state?.settings.ownerName || "Owner",
    collectedById: isLive ? actor?.userId : undefined,
  };
  const collectorName = handleApproveClaimPaymentCollector.collectedByName;
  const collectorId = handleApproveClaimPaymentCollector.collectedById;

  function handleMarkPaid(
    student: Student,
    method: PaymentMethod = "Cash",
    opts?: {
      amount?: number;
      note?: string;
      utrRef?: string;
      paidDate?: string;
    },
    onCreated?: (payment: PaymentRecord) => void
  ) {
    const paidDate = opts?.paidDate || todayISO();
    const bal = getStudentBalanceSummary(student);
    const amountPaid = Math.max(
      1,
      Math.round(opts?.amount ?? (bal.balanceDue > 0 ? bal.balanceDue : student.monthlyFee))
    );
    const hasPriorPayments = (state?.payments ?? []).some(
      (p) => p.studentId === student.id && !p.isPartial
    );
    const cycle = computePaymentCycleUpdate(student, amountPaid, {
      paidDate,
      hasPriorPayments,
    });
    const receiptNo = isLive
      ? undefined
      : generateNextReceiptNo(state?.payments ?? [], paidDate);

    const payment: PaymentRecord = {
      id: generateId("pay"),
      studentId: student.id,
      studentName: student.name,
      blockId: student.blockId,
      seatNumber: student.seatNumber,
      seatId: student.seatId,
      shift: student.shift,
      amount: amountPaid,
      paidDate,
      monthLabel: formatMonthLabel(paidDate),
      method,
      receiptNo,
      note: opts?.note?.trim() || undefined,
      dueDateSnapshot: cycle.dueDateSnapshot,
      discountAmount: !cycle.isPartial ? bal.discountAmount : undefined,
      isPartial: cycle.isPartial,
      utrRef: opts?.utrRef?.trim() || undefined,
      collectedByName: collectorName,
      collectedById: collectorId,
    };

    const cycleUpdate = {
      paidTowardsDue: cycle.nextPaidTowardsDue,
      discountAmount: cycle.nextDiscountAmount,
      discountReason: cycle.nextDiscountReason,
    };

    if (isLive && supabaseHandlers) {
      const prevStudentSnapshot = student;
      const tempPaymentId = payment.id;

      // Optimistically update student due date & payments immediately so totals refresh with zero lag
      setState((prev) =>
        prev
          ? {
              ...prev,
              students: prev.students.map((s) =>
                s.id === student.id
                  ? {
                      ...s,
                      feeDueDate: cycle.nextDueDate,
                      paidTowardsDue: cycle.nextPaidTowardsDue,
                      discountAmount: cycle.nextDiscountAmount,
                      discountReason: cycle.nextDiscountReason,
                    }
                  : s
              ),
              payments: [payment, ...prev.payments],
            }
          : prev
      );

      supabaseHandlers
        .onRecordPayment(student.id, cycle.nextDueDate, payment, cycleUpdate)
        .then((savedPayment) => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  payments: prev.payments.map((p) =>
                    p.id === tempPaymentId ? savedPayment : p
                  ),
                }
              : prev
          );
          showToast(t.appShell.paymentRecorded(student.name, method));
          onCreated?.(savedPayment);
        })
        .catch((err) => {
          // Roll back optimistic update on failure
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: prev.students.map((s) =>
                    s.id === student.id ? prevStudentSnapshot : s
                  ),
                  payments: prev.payments.filter((p) => p.id !== tempPaymentId),
                }
              : prev
          );
          showToast(
            err instanceof Error ? err.message : t.admin.toastError
          );
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id
          ? {
              ...s,
              feeDueDate: cycle.nextDueDate,
              paidTowardsDue: cycle.nextPaidTowardsDue,
              discountAmount: cycle.nextDiscountAmount,
              discountReason: cycle.nextDiscountReason,
            }
          : s
      ),
      payments: [payment, ...prev.payments],
    }));
    showToast(t.appShell.paymentRecorded(student.name, method));
    onCreated?.(payment);
  }

  function handleApplyDiscount(student: Student, amount: number, reason: string) {
    const cleanAmount = Math.max(0, Math.min(student.monthlyFee, Math.round(amount)));
    const remainingAfterDiscount = Math.max(
      0,
      student.monthlyFee - (student.paidTowardsDue || 0) - cleanAmount
    );
    const shouldAdvance = remainingAfterDiscount === 0 && cleanAmount > 0;
    const nextDue = shouldAdvance
      ? addMonths(student.feeDueDate, 1)
      : student.feeDueDate;
    const nextUpdate = {
      dueDate: nextDue,
      paidTowardsDue: shouldAdvance ? 0 : student.paidTowardsDue || 0,
      discountAmount: shouldAdvance ? 0 : cleanAmount,
      discountReason: shouldAdvance ? undefined : reason || undefined,
    };

    const toastMsg =
      cleanAmount === 0
        ? t.fees.discountClearedToast(student.name)
        : t.fees.discountAppliedToast(student.name, `₹${cleanAmount}`);

    if (isLive && supabaseHandlers?.onUpdateDiscount) {
      supabaseHandlers
        .onUpdateDiscount(student.id, nextUpdate)
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: prev.students.map((s) =>
                    s.id === student.id
                      ? {
                          ...s,
                          feeDueDate: nextUpdate.dueDate,
                          paidTowardsDue: nextUpdate.paidTowardsDue,
                          discountAmount: nextUpdate.discountAmount,
                          discountReason: nextUpdate.discountReason,
                        }
                      : s
                  ),
                }
              : prev
          );
          showToast(toastMsg);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id
          ? {
              ...s,
              feeDueDate: nextUpdate.dueDate,
              paidTowardsDue: nextUpdate.paidTowardsDue,
              discountAmount: nextUpdate.discountAmount,
              discountReason: nextUpdate.discountReason,
            }
          : s
      ),
    }));
    showToast(toastMsg);
  }

  function handleApproveClaim(
    claim: PaymentClaim,
    method: PaymentMethod,
    note?: string
  ) {
    if (!state) return;
    const student = state.students.find((s) => s.id === claim.studentId);
    if (!student) {
      showToast("Student not found.");
      return;
    }

    const today = todayISO();
    const bal = getStudentBalanceSummary(student);
    const hasPriorPayments = state.payments.some(
      (p) => p.studentId === student.id && !p.isPartial
    );
    const cycle = computePaymentCycleUpdate(student, claim.amount, {
      paidDate: today,
      hasPriorPayments,
    });
    const receiptNo = isLive
      ? undefined
      : generateNextReceiptNo(state.payments, today);

    const payment: PaymentRecord = {
      id: generateId("pay"),
      studentId: student.id,
      studentName: student.name,
      blockId: student.blockId,
      seatNumber: student.seatNumber,
      seatId: student.seatId,
      shift: student.shift,
      amount: claim.amount,
      paidDate: today,
      monthLabel: formatMonthLabel(today),
      method,
      receiptNo,
      note: note?.trim() || claim.note || undefined,
      dueDateSnapshot: cycle.dueDateSnapshot,
      discountAmount: !cycle.isPartial ? bal.discountAmount : undefined,
      isPartial: cycle.isPartial,
      utrRef: claim.utrRef,
      collectedByName: collectorName,
      collectedById: collectorId,
    };

    const cycleUpdate = {
      paidTowardsDue: cycle.nextPaidTowardsDue,
      discountAmount: cycle.nextDiscountAmount,
      discountReason: cycle.nextDiscountReason,
    };

    if (isLive && supabaseHandlers) {
      supabaseHandlers
        .onRecordPayment(student.id, cycle.nextDueDate, payment, cycleUpdate)
        .then(async (savedPayment) => {
          if (supabaseHandlers.onUpdateClaimStatus) {
            await supabaseHandlers.onUpdateClaimStatus(claim.id, "approved", {
              paymentId: savedPayment.id,
            });
          }
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: prev.students.map((s) =>
                    s.id === student.id
                      ? {
                          ...s,
                          feeDueDate: cycle.nextDueDate,
                          paidTowardsDue: cycle.nextPaidTowardsDue,
                          discountAmount: cycle.nextDiscountAmount,
                          discountReason: cycle.nextDiscountReason,
                        }
                      : s
                  ),
                  payments: [savedPayment, ...prev.payments],
                  paymentClaims: (prev.paymentClaims ?? []).map((c) =>
                    c.id === claim.id
                      ? {
                          ...c,
                          status: "approved",
                          decidedAt: new Date().toISOString(),
                          paymentId: savedPayment.id,
                        }
                      : c
                  ),
                }
              : prev
          );
          showToast(t.fees.claimApprovedToast(student.name, `₹${claim.amount}`));
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id
          ? {
              ...s,
              feeDueDate: cycle.nextDueDate,
              paidTowardsDue: cycle.nextPaidTowardsDue,
              discountAmount: cycle.nextDiscountAmount,
              discountReason: cycle.nextDiscountReason,
            }
          : s
      ),
      payments: [payment, ...prev.payments],
      paymentClaims: (prev.paymentClaims ?? []).map((c) =>
        c.id === claim.id
          ? {
              ...c,
              status: "approved",
              decidedAt: new Date().toISOString(),
              paymentId: payment.id,
            }
          : c
      ),
    }));
    showToast(t.fees.claimApprovedToast(student.name, `₹${claim.amount}`));
  }

  function handleRejectClaim(claim: PaymentClaim, reason: string) {
    if (isLive && supabaseHandlers?.onUpdateClaimStatus) {
      supabaseHandlers
        .onUpdateClaimStatus(claim.id, "rejected", {
          rejectReason: reason || undefined,
        })
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  paymentClaims: (prev.paymentClaims ?? []).map((c) =>
                    c.id === claim.id
                      ? {
                          ...c,
                          status: "rejected",
                          rejectReason: reason || undefined,
                          decidedAt: new Date().toISOString(),
                        }
                      : c
                  ),
                }
              : prev
          );
          showToast(t.fees.claimRejectedToast(claim.studentName));
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      paymentClaims: (prev.paymentClaims ?? []).map((c) =>
        c.id === claim.id
          ? {
              ...c,
              status: "rejected",
              rejectReason: reason || undefined,
              decidedAt: new Date().toISOString(),
            }
          : c
      ),
    }));
    showToast(t.fees.claimRejectedToast(claim.studentName));
  }

  function handleToggleClaimsDisabled(student: Student, disabled: boolean) {
    const toastMsg = disabled
      ? lang === "hinglish"
        ? `${student.name} ke liye online claim band kar diye gaye.`
        : `Payment claims disabled for ${student.name}.`
      : lang === "hinglish"
      ? `${student.name} ke liye online claim dobara chalu ho gaye.`
      : `Payment claims re-enabled for ${student.name}.`;

    if (isLive && supabaseHandlers?.onToggleClaimsDisabled) {
      supabaseHandlers
        .onToggleClaimsDisabled(student.id, disabled)
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: prev.students.map((s) =>
                    s.id === student.id ? { ...s, claimsDisabled: disabled } : s
                  ),
                }
              : prev
          );
          showToast(toastMsg);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id ? { ...s, claimsDisabled: disabled } : s
      ),
    }));
    showToast(toastMsg);
  }

  async function handleBulkImportStudents(imported: Student[]) {
    if (imported.length === 0) return;
    const toastMsg =
      lang === "hinglish"
        ? `${imported.length} students import ho gaye.`
        : `Imported ${imported.length} students.`;

    if (isLive && supabaseHandlers?.onBulkImportStudents) {
      const saved = await supabaseHandlers.onBulkImportStudents(imported);
      setState((prev) =>
        prev ? { ...prev, students: [...saved, ...prev.students] } : prev
      );
      showToast(toastMsg);
      return;
    }

    updateState((prev) => ({
      ...prev,
      students: [...imported, ...prev.students],
    }));
    showToast(toastMsg);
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
          showToast(t.appShell.waitingAdded(entry.name));
        })
        .catch((err) => {
          showToast(
            err instanceof Error ? err.message : t.admin.toastError
          );
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      waitingList: [...prev.waitingList, payload],
    }));
    showToast(t.appShell.waitingAdded(entry.name));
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
          showToast(t.appShell.waitingRemoved);
        })
        .catch((err) => {
          showToast(
            err instanceof Error ? err.message : t.admin.toastError
          );
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      waitingList: prev.waitingList.filter((w) => w.id !== id),
    }));
    showToast(t.appShell.waitingRemoved);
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
      gender: entry.gender,
      notes: entry.notes,
    });
    setStudentModalOpen(true);
  }

  function handleApproveJoinRequest(
    request: JoinRequest,
    studentData: Omit<Student, "id">
  ) {
    const seatLabel = state
      ? formatStudentSeatLabel(
          state.settings,
          studentData.blockId,
          studentData.seatNumber
        )
      : `#${studentData.seatNumber}`;

    if (isLive && supabaseHandlers) {
      const payload: Student = { ...studentData, id: generateId("st") };
      supabaseHandlers
        .onSaveStudent(payload)
        .then(async (savedStudent) => {
          if (supabaseHandlers.onUpdateJoinRequestStatus) {
            await supabaseHandlers.onUpdateJoinRequestStatus(
              request.id,
              "approved",
              savedStudent.id
            );
          }
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: [...prev.students, savedStudent],
                  joinRequests: (prev.joinRequests ?? []).map((r) =>
                    r.id === request.id
                      ? {
                          ...r,
                          status: "approved",
                          decidedAt: new Date().toISOString(),
                          decidedStudentId: savedStudent.id,
                        }
                      : r
                  ),
                }
              : prev
          );
          showToast(t.joinRequests.toastApproved(request.name, seatLabel));
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    const newStudent: Student = { ...studentData, id: generateId("st") };
    updateState((prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
      joinRequests: (prev.joinRequests ?? []).map((r) =>
        r.id === request.id
          ? {
              ...r,
              status: "approved",
              decidedAt: new Date().toISOString(),
              decidedStudentId: newStudent.id,
            }
          : r
      ),
    }));
    showToast(t.joinRequests.toastApproved(request.name, seatLabel));
  }

  function handleSetJoinRequestStatus(
    request: JoinRequest,
    status: "rejected" | "blocked"
  ) {
    const toastMsg =
      status === "blocked"
        ? t.joinRequests.toastBlocked(request.name)
        : t.joinRequests.toastRejected(request.name);

    if (isLive && supabaseHandlers?.onUpdateJoinRequestStatus) {
      supabaseHandlers
        .onUpdateJoinRequestStatus(request.id, status)
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  joinRequests: (prev.joinRequests ?? []).map((r) =>
                    r.id === request.id
                      ? { ...r, status, decidedAt: new Date().toISOString() }
                      : r
                  ),
                }
              : prev
          );
          showToast(toastMsg);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      joinRequests: (prev.joinRequests ?? []).map((r) =>
        r.id === request.id
          ? { ...r, status, decidedAt: new Date().toISOString() }
          : r
      ),
    }));
    showToast(toastMsg);
  }

  function handleDeleteJoinRequest(request: JoinRequest) {
    if (isLive && supabaseHandlers?.onDeleteJoinRequest) {
      supabaseHandlers
        .onDeleteJoinRequest(request.id)
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  joinRequests: (prev.joinRequests ?? []).filter(
                    (r) => r.id !== request.id
                  ),
                }
              : prev
          );
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      joinRequests: (prev.joinRequests ?? []).filter((r) => r.id !== request.id),
    }));
  }

  function handleCheckIn(student: Student, source: "manual" | "kiosk" = "manual") {
    const today = getISTDateISO();
    const shiftCfg = state?.settings.shifts.find((s) => s.id === student.shift);
    const flagCheck = evaluateShiftTimingFlag(
      shiftCfg?.startTime,
      shiftCfg?.endTime
    );

    if (isLive && supabaseHandlers?.onCheckIn) {
      supabaseHandlers
        .onCheckIn(student.id, today, source)
        .then((rec) => {
          setState((prev) =>
            prev ? { ...prev, attendance: [rec, ...(prev.attendance ?? [])] } : prev
          );
          if (flagCheck.flagged && flagCheck.flagReason) {
            showToast(
              lang === "hinglish"
                ? `Warning: ${student.name} shift ke bahar check-in hue (${flagCheck.flagReason}).`
                : `Warning: ${student.name} checked in outside shift (${flagCheck.flagReason}).`
            );
          } else {
            showToast(`${student.name} checked in.`);
          }
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    const rec: AttendanceRecord = {
      id: generateId("att"),
      studentId: student.id,
      attendanceDate: today,
      checkIn: new Date().toISOString(),
      checkOut: null,
      source,
      flagged: flagCheck.flagged,
      flagReason: flagCheck.flagReason,
    };
    updateState((prev) => ({
      ...prev,
      attendance: [rec, ...(prev.attendance ?? [])],
    }));
    if (flagCheck.flagged && flagCheck.flagReason) {
      showToast(
        lang === "hinglish"
          ? `Warning: ${student.name} shift ke bahar check-in hue (${flagCheck.flagReason}).`
          : `Warning: ${student.name} checked in outside shift (${flagCheck.flagReason}).`
      );
    } else {
      showToast(`${student.name} checked in.`);
    }
  }

  function handleCheckOut(record: AttendanceRecord) {
    if (isLive && supabaseHandlers?.onCheckOut) {
      supabaseHandlers
        .onCheckOut(record.id)
        .then((updated) => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  attendance: (prev.attendance ?? []).map((r) =>
                    r.id === record.id ? updated : r
                  ),
                }
              : prev
          );
          showToast("Checked out.");
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    const nowIso = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      attendance: (prev.attendance ?? []).map((r) =>
        r.id === record.id ? { ...r, checkOut: nowIso } : r
      ),
    }));
    showToast("Checked out.");
  }

  function handleResetPortalToken(student: Student) {
    const ok = window.confirm(
      `Reset personal portal link for ${student.name}? The old link will stop working.`
    );
    if (!ok) return;

    if (isLive && supabaseHandlers?.onResetPortalToken) {
      supabaseHandlers
        .onResetPortalToken(student.id)
        .then((nextToken) => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  students: prev.students.map((s) =>
                    s.id === student.id ? { ...s, portalToken: nextToken } : s
                  ),
                }
              : prev
          );
          showToast(`Portal link reset for ${student.name}.`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    const nextToken = `demo-token-${generatePortalToken().slice(0, 12)}`;
    updateState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === student.id ? { ...s, portalToken: nextToken } : s
      ),
    }));
    showToast(`Portal link reset for ${student.name}.`);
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
    setMoreOpen(false);
    setResetConfirmOpen(true);
  }

  function confirmResetDemo() {
    setState(resetState());
    setDemoDirty(false);
    setDemoBannerDismissed(false);
    setDemoViewAs("owner");
    setResetConfirmOpen(false);
    setMoreOpen(false);
    showToast(t.appShell.resetSuccess);
  }

  async function handleAddStaff(input: {
    name: string;
    email: string;
    permissions: StaffPermissions;
  }): Promise<{ ok: boolean; emailSent: boolean; staff?: StaffMember; error?: string }> {
    if (isLive && supabaseHandlers?.onAddStaff) {
      try {
        const created = await supabaseHandlers.onAddStaff(input);
        setState((prev) =>
          prev ? { ...prev, staff: [...(prev.staff ?? []), created] } : prev
        );
        let emailSent = false;
        if (supabaseHandlers.onSendStaffInviteEmail) {
          const emailRes = await supabaseHandlers.onSendStaffInviteEmail(created.id);
          emailSent = emailRes.ok;
          if (emailRes.ok) {
            showToast(t.staff.toastInviteSent(created.email));
          } else {
            showToast(t.staff.toastInviteFailed(emailRes.error || "email error"));
          }
        } else {
          showToast(t.staff.toastAdded(created.name));
        }
        return { ok: true, emailSent, staff: created };
      } catch (err) {
        const msg = err instanceof Error ? err.message : t.admin.toastError;
        showToast(msg);
        return { ok: false, emailSent: false, error: msg };
      }
    }

    const demoStaff: StaffMember = {
      id: generateId("staff"),
      name: input.name,
      email: input.email.trim().toLowerCase(),
      permissions: input.permissions,
      status: "invited",
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      staff: [...(prev.staff ?? []), demoStaff],
    }));
    showToast(t.staff.toastInviteSent(demoStaff.email));
    return { ok: true, emailSent: true, staff: demoStaff };
  }

  async function handleResendStaffInvite(
    staff: StaffMember
  ): Promise<{ ok: boolean; error?: string }> {
    if (isLive && supabaseHandlers?.onSendStaffInviteEmail) {
      const res = await supabaseHandlers.onSendStaffInviteEmail(staff.id);
      if (res.ok) {
        showToast(t.staff.toastInviteSent(staff.email));
      } else {
        showToast(t.staff.toastInviteFailed(res.error || "email error"));
      }
      return res;
    }
    showToast(t.staff.toastInviteSent(staff.email));
    return { ok: true };
  }

  function handleUpdateStaff(
    staffId: string,
    patch: { permissions?: StaffPermissions; status?: "active" | "disabled" }
  ) {
    const existing = state?.staff?.find((s) => s.id === staffId);
    const name = existing?.name ?? "Staff";

    if (isLive && supabaseHandlers?.onUpdateStaff) {
      supabaseHandlers
        .onUpdateStaff(staffId, patch)
        .then((updated) => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  staff: (prev.staff ?? []).map((s) =>
                    s.id === staffId ? updated : s
                  ),
                }
              : prev
          );
          if (patch.status === "disabled") showToast(t.staff.toastDisabled(name));
          else if (patch.status === "active") showToast(t.staff.toastEnabled(name));
          else showToast(t.staff.toastUpdated(name));
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      staff: (prev.staff ?? []).map((s) =>
        s.id === staffId ? { ...s, ...patch } : s
      ),
    }));
    if (patch.status === "disabled") showToast(t.staff.toastDisabled(name));
    else if (patch.status === "active") showToast(t.staff.toastEnabled(name));
    else showToast(t.staff.toastUpdated(name));
    if (patch.status === "disabled" && demoViewAs === staffId) {
      setDemoViewAs("owner");
    }
  }

  function handleRemoveStaff(staff: StaffMember) {
    const ok = window.confirm(t.staff.removeConfirm(staff.name));
    if (!ok) return;

    if (isLive && supabaseHandlers?.onRemoveStaff) {
      supabaseHandlers
        .onRemoveStaff(staff.id)
        .then(() => {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  staff: (prev.staff ?? []).filter((s) => s.id !== staff.id),
                }
              : prev
          );
          showToast(t.staff.toastRemoved(staff.name));
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : t.admin.toastError);
        });
      return;
    }

    updateState((prev) => ({
      ...prev,
      staff: (prev.staff ?? []).filter((s) => s.id !== staff.id),
    }));
    if (demoViewAs === staff.id) {
      setDemoViewAs("owner");
    }
    showToast(t.staff.toastRemoved(staff.name));
  }

  const activeDemoStaff = !isLive
    ? (state?.staff ?? []).filter((s) => s.status === "active")
    : [];

  const effectiveActor: CurrentActor = isLive
    ? actor ??
      buildActorFromRole("owner", {
        name: state?.settings.ownerName || "Owner",
        email: userEmail,
      })
    : (() => {
        if (demoViewAs === "owner") {
          return buildActorFromRole("owner", {
            name: state?.settings.ownerName || "Owner",
          });
        }
        const selected = activeDemoStaff.find((s) => s.id === demoViewAs);
        if (!selected) {
          return buildActorFromRole("owner", {
            name: state?.settings.ownerName || "Owner",
          });
        }
        return buildActorFromRole("staff", { staff: selected });
      })();

  const isOwner = isOwnerActor(effectiveActor);
  const canAdmission = hasPermission(effectiveActor, "admission");
  const canFees = hasPermission(effectiveActor, "fees");
  const canAttendance = hasPermission(effectiveActor, "attendance");
  const canReports = hasPermission(effectiveActor, "reports");

  const isTabAllowed = (id: TabId): boolean => {
    switch (id) {
      case "dashboard":
      case "seats":
        return true;
      case "students":
      case "requests":
      case "waiting":
        return canAdmission;
      case "attendance":
        return canAttendance;
      case "fees":
        return canFees;
      case "reports":
        return canReports;
      case "settings":
        return isOwner;
    }
  };

  useEffect(() => {
    if (!isTabAllowed(tab)) {
      setTab("dashboard");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, canAdmission, canFees, canAttendance, canReports, tab]);

  if (!state) {
  return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-[#57534E]">
            {t.appShell.loadingDemo}
          </p>
        </div>
      </div>
    );
  }

  const visibleNavItems = navItems.filter((item) => isTabAllowed(item.id));
  const visibleMoreSheetTabs = MORE_SHEET_TABS.filter((id) => isTabAllowed(id));
  const isMoreTabActive = visibleMoreSheetTabs.includes(tab);
  const pendingJoinCount = canAdmission
    ? (state.joinRequests ?? []).filter((r) => r.status === "pending").length
    : 0;
  const pendingClaimsCount = canFees
    ? (state.paymentClaims ?? []).filter(
        (c) => getEffectiveClaimStatus(c) === "pending"
      ).length
    : 0;
  const primaryMobileItems = visibleNavItems.filter((item) =>
    PRIMARY_MOBILE_TABS.includes(item.id)
  );
  const moreSheetItems = visibleNavItems.filter((item) =>
    MORE_SHEET_TABS.includes(item.id)
  );

  const staffPermSummary = !isOwner
    ? STAFF_PERMISSION_KEYS.filter((k) => effectiveActor.permissions[k])
        .map((k) =>
          k === "admission"
            ? t.staff.permAdmission
            : k === "fees"
            ? t.staff.permFees
            : k === "attendance"
            ? t.staff.permAttendance
            : t.staff.permReports
        )
        .join(", ")
    : "";

  const demoSubscriptionSummary: SubscriptionSummary = {
    status: "trial",
    daysRemaining: 11,
    isExpiringSoon: false,
    expiryDate: new Date(Date.now() + 11 * 24 * 60 * 60 * 1000).toISOString(),
    formattedExpiry: new Date(
      Date.now() + 11 * 24 * 60 * 60 * 1000
    ).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
  };

  const effectiveSubscriptionSummary = isLive
    ? subscriptionSummary
    : demoSubscriptionSummary;

  const effectiveOpenPlanPicker = isLive
    ? onOpenPlanPicker
    : () => setDemoPlanOpen(true);

return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAF7F2] text-[#1C1917]">
      {/* Tablet Compact Icon Rail (768px - 1023px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col items-center border-r border-[#E7E2D9] bg-white py-3 md:flex lg:hidden">
        <Link href="/" className="mb-4" aria-label={t.common.landingPage}>
          <Logo compact />
        </Link>

        <nav className="flex flex-1 flex-col items-center gap-1.5 px-1.5" aria-label="Primary navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
          return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[48px] w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-semibold transition ${
                  active
                    ? "bg-teal-700 text-white"
                    : "text-[#57534E] hover:bg-[#F4EFE6] hover:text-[#1C1917]"
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.id === "requests" && pendingJoinCount > 0 && (
                  <span
                    className={`absolute right-1 top-1 min-w-[16px] rounded-full px-1 text-center text-[9px] font-bold leading-4 tabular-nums ${
                      active
                        ? "bg-white text-teal-800"
                        : "bg-[#B45309] text-white"
                    }`}
                  >
                    {pendingJoinCount}
                  </span>
                )}
                <span className="max-w-full truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-2 border-t border-[#E7E2D9] pt-3">
          {isLive && isOwner && onOpenPlanPicker && (
            <button
              type="button"
              onClick={onOpenPlanPicker}
              title={t.nav.planBilling}
              aria-label={t.nav.planBilling}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] text-teal-800 transition hover:bg-[#dcece9]"
            >
              <IconSparkle className="h-4.5 w-4.5" />
            </button>
          )}
          {isLive ? (
            onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title={t.common.logout}
                aria-label={t.common.logout}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D6CFC2] bg-white text-[#57534E] transition hover:border-rose-200 hover:bg-[#FDF0F2] hover:text-rose-700"
              >
                <IconLogOut className="h-4 w-4" />
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={handleResetDemo}
              title={t.common.resetDemo}
              aria-label={t.common.resetDemo}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D6CFC2] bg-white text-[#57534E] transition hover:bg-[#F4EFE6] hover:text-[#1C1917]"
            >
              <IconRefresh className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Desktop Full Sidebar (>= 1024px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-[#E7E2D9] bg-white lg:flex">
        <div className="border-b border-[#E7E2D9] px-5 py-4">
          <Link href="/">
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Sidebar navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
          return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
                  active
                    ? "bg-teal-700 text-white"
                    : "text-[#44403C] hover:bg-[#F4EFE6] hover:text-[#1C1917]"
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.id === "requests" && pendingJoinCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? "bg-white/25 text-white"
                        : "bg-[#B45309] text-white"
                    }`}
                  >
                    {pendingJoinCount}
                  </span>
                )}
                {item.id === "fees" && pendingClaimsCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? "bg-white/25 text-white"
                        : "bg-[#B45309] text-white"
                    }`}
                  >
                    {pendingClaimsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#E7E2D9] p-3">
          <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3 text-xs">
            <p className="truncate font-semibold text-[#1C1917]">
              {state.settings.libraryName}
            </p>
            <p className="mt-0.5 truncate text-[#57534E]">
              {formatLocation(state.settings.area, state.settings.city)}
            </p>
            <p className="mt-1.5 truncate text-[11px] font-medium text-teal-800">
              {isLive
                ? `${isOwner ? t.staff.roleOwner : t.staff.roleStaff}${userEmail ? ` · ${userEmail}` : ""}`
                : t.nav.demoSavedLocally}
            </p>
            {isLive &&
              accessibleLibraries &&
              accessibleLibraries.length > 1 &&
              onSwitchLibrary && (
                <select
                  aria-label={t.staff.switchLibraryLabel}
                  value={libraryId ?? ""}
                  onChange={(e) => onSwitchLibrary(e.target.value)}
                  className="mt-2 min-h-[34px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2 text-[11px] font-semibold text-[#1C1917] outline-none focus:border-teal-700"
                >
                  {accessibleLibraries.map((lib) => (
                    <option key={lib.id} value={lib.id}>
                      {lib.name} ({lib.role === "owner" ? t.staff.roleOwner : t.staff.roleStaff})
                    </option>
                  ))}
                </select>
              )}
          </div>

          {isLive && isOwner && onOpenPlanPicker && (
            <button
              type="button"
              onClick={onOpenPlanPicker}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
            >
              <IconSparkle className="h-3.5 w-3.5" />
              {t.nav.planBilling}
            </button>
          )}

          {isLive ? (
            onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:border-rose-200 hover:bg-[#FDF0F2] hover:text-rose-700"
              >
                <IconLogOut className="h-3.5 w-3.5" />
                {t.common.logout}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#F4EFE6] hover:text-[#1C1917]"
            >
              <IconRefresh className="h-3.5 w-3.5" />
              {t.common.resetDemo}
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="md:pl-[76px] lg:pl-60">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#E7E2D9] bg-[#FAF7F2]/95 px-4 py-2.5 backdrop-blur-xs sm:px-6 sm:py-3">
          {/* Mobile / Tablet Title */}
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Link href="/" className="shrink-0 md:hidden" aria-label={t.common.landingPage}>
              <Logo compact />
            </Link>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-[#1C1917]">
                {state.settings.libraryName}
              </p>
              <p className="truncate text-[11px] text-[#57534E]">
                {formatLocation(state.settings.area, state.settings.city)}
              </p>
            </div>
          </div>

          {/* Desktop Mode Pill */}
          <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
            {isLive ? (
              <>
                <span className="shrink-0 rounded-full border border-emerald-200 bg-[#EFFAF5] px-2.5 py-0.5 text-xs font-semibold text-[#065F46]">
                  {t.nav.liveBadge}
                </span>
                <span className="truncate text-xs text-[#57534E]">
                  {t.nav.liveSyncNote}
                </span>
              </>
            ) : (
              <>
                <span className="shrink-0 rounded-full border border-[#F3DFB6] bg-[#FEF6E4] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]">
                  {t.nav.demoBadge}
                </span>
                <span className="truncate text-xs text-[#57534E]">
                  {t.nav.demoLocalNote}
                </span>
              </>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-2">
            {!isLive && activeDemoStaff.length > 0 && (
              <select
                aria-label={t.staff.viewAsLabel}
                value={demoViewAs}
                onChange={(e) => setDemoViewAs(e.target.value)}
                className="hidden min-h-[34px] rounded-lg border border-[#D6CFC2] bg-white px-2 text-xs font-semibold text-[#1C1917] outline-none focus:border-teal-700 sm:block"
              >
                <option value="owner">
                  {t.staff.roleOwner}
                </option>
                {activeDemoStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({t.staff.roleStaff})
                  </option>
                ))}
              </select>
            )}
            <LanguageToggle compact />
            <Link
              href="/"
              className="hidden min-h-[34px] items-center rounded-lg border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#F4EFE6] sm:inline-flex"
            >
              {t.common.landingPage}
            </Link>
          </div>
        </header>

        {/* Demo Trial & Login CTA Banner (visible on mobile & desktop, never covers content) */}
        {!isLive && (
          <div className="border-b border-[#CCE3DF] bg-[#EEF6F4] px-4 py-2 sm:px-6">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#134E4A]">
                {lang === "hinglish"
                  ? "Apni library ke liye:"
                  : "For your library:"}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/login?mode=signup"
                  className="inline-flex min-h-[34px] items-center justify-center whitespace-nowrap rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  {lang === "hinglish"
                    ? "14 din FREE trial shuru karein"
                    : "Start 14-day FREE trial"}
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[34px] items-center justify-center whitespace-nowrap rounded-lg border border-[#CCE3DF] bg-white px-3 text-xs font-semibold text-[#134E4A] transition hover:bg-[#FAF7F2]"
                >
                  Login
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Demo View-as Switcher (keeps top header readable on narrow phones) */}
        {!isLive && activeDemoStaff.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2D9] bg-[#F4EFE6]/70 px-4 py-1.5 sm:hidden">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 text-[11px] font-medium text-[#57534E]">
                {t.staff.viewAsLabel}
              </span>
              <select
                aria-label={t.staff.viewAsLabel}
                value={demoViewAs}
                onChange={(e) => setDemoViewAs(e.target.value)}
                className="min-h-[30px] max-w-[165px] rounded-lg border border-[#D6CFC2] bg-white px-2 text-xs font-semibold text-[#1C1917] outline-none focus:border-teal-700"
              >
                <option value="owner">{t.staff.roleOwner}</option>
                {activeDemoStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({t.staff.roleStaff})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Staff Preview / Active Staff Banner */}
        {!isOwner && (
          <div className="border-b border-[#CCE3DF] bg-[#EEF6F4] px-4 py-1.5 text-center text-xs font-semibold text-[#115E59] sm:px-6">
            {isLive
              ? `${effectiveActor.name} (${t.staff.roleStaff}) · ${staffPermSummary || "Seat Map only"}`
              : t.staff.demoRoleBanner(effectiveActor.name, staffPermSummary)}
          </div>
        )}

        {/* Active View */}
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 md:pb-10 lg:pt-6">
          {!isLive && demoDirty && !demoBannerDismissed && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F3DFB6] bg-[#FEF6E4] px-3.5 py-2.5 text-xs text-[#78350F]">
              <span className="font-medium">
                {lang === "hinglish"
                  ? "Demo data purana/badla hua hai — fresh dekhne ke liye reset karein."
                  : "Demo data has been modified — reset anytime to restore fresh sample data."}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="min-h-[32px] rounded-lg bg-[#B45309] px-3 text-xs font-semibold text-white transition hover:bg-[#92400E]"
                >
                  {lang === "hinglish" ? "Reset karein" : "Reset demo"}
                </button>
                <button
                  type="button"
                  onClick={() => setDemoBannerDismissed(true)}
                  className="min-h-[32px] rounded-lg px-2 text-xs font-semibold text-[#92400E] hover:bg-[#F3DFB6]/40"
                  aria-label={t.common.dismiss}
                >
                  ×
                </button>
              </div>
            </div>
          )}
          {tab === "dashboard" && (
            <DashboardView
              state={state}
              subscriptionSummary={effectiveSubscriptionSummary}
              actorName={effectiveActor.name}
              isOwner={isOwner}
              canAdmission={canAdmission}
              canFees={canFees}
              canReports={canReports}
              onNavigate={(nextTab) => {
                if (isTabAllowed(nextTab)) setTab(nextTab);
              }}
              onOpenAddStudent={() => {
                if (!canAdmission) return;
                setEditingStudent(null);
                setPendingWaitingId(null);
                setPrefillStudent(null);
                setStudentModalOpen(true);
              }}
              onUpdateSettings={handleUpdateSettings}
            />
          )}

          {tab === "seats" && (
            <SeatMapView
              state={state}
              canAdmission={canAdmission}
              canFees={canFees}
              onAssignNewToSeat={handleAssignNewToSeat}
              onAssignWaitingToSeat={handleAssignWaitingToSeat}
              onEditStudent={(st) => {
                if (!canAdmission) return;
                setEditingStudent(st);
                setPrefillStudent(null);
                setPendingWaitingId(null);
                setStudentModalOpen(true);
              }}
              onDeleteStudent={(st) => {
                if (!canAdmission) return;
                handleDeleteStudent(st);
              }}
              onOpenFees={
                canFees
                  ? (studentId: string) => {
                      setHighlightFeeStudentId(studentId);
                      setTab("fees");
                    }
                  : undefined
              }
              onOpenSettings={() => {
                if (isOwner) setTab("settings");
              }}
              onUpdateSettings={handleUpdateSettings}
            />
          )}

          {tab === "students" && canAdmission && (
            <StudentsView
              state={state}
              canAdmission={canAdmission}
              onAddStudent={() => {
                if (!canAdmission) return;
                setEditingStudent(null);
                setPendingWaitingId(null);
                setPrefillStudent(null);
                setStudentModalOpen(true);
              }}
              onEditStudent={(st) => {
                if (!canAdmission) return;
                setEditingStudent(st);
                setPrefillStudent(null);
                setPendingWaitingId(null);
                setStudentModalOpen(true);
              }}
              onDeleteStudent={(st) => {
                if (!canAdmission) return;
                handleDeleteStudent(st);
              }}
              onResetPortalToken={isOwner ? handleResetPortalToken : undefined}
              onCopyToast={showToast}
              onOpenImport={canAdmission ? () => setImportModalOpen(true) : undefined}
              onToggleClaimsDisabled={canFees ? handleToggleClaimsDisabled : undefined}
            />
          )}

          {tab === "attendance" && canAttendance && (
            <AttendanceView
              state={state}
              libraryId={libraryId}
              isDemo={!isLive}
              onCheckIn={handleCheckIn}
              onCheckOut={handleCheckOut}
            />
          )}

          {tab === "fees" && canFees && (
            <FeesView
              state={state}
              canViewReports={canReports}
              highlightStudentId={highlightFeeStudentId}
              onHighlightDone={clearHighlightFeeStudent}
              onMarkPaid={handleMarkPaid}
              onApplyDiscount={handleApplyDiscount}
              onApproveClaim={handleApproveClaim}
              onRejectClaim={handleRejectClaim}
              onToggleClaimsDisabled={handleToggleClaimsDisabled}
            />
          )}

          {tab === "waiting" && canAdmission && (
            <EnquiryView
              state={state}
              onAddEnquiry={handleAddWaiting}
              onRemoveEnquiry={handleRemoveWaiting}
              onStartAdmission={(entry) => {
                setEditingStudent(null);
                setPendingWaitingId(entry.id);
                setPrefillStudent({
                  name: entry.name,
                  phone: entry.phone,
                  shift: entry.preferredShift,
                  monthlyFee: entry.budgetFee,
                  examTarget:
                    entry.examTarget && entry.examTarget !== "Other"
                      ? entry.examTarget
                      : undefined,
                  gender: entry.gender,
                  notes: entry.notes,
                });
                setStudentModalOpen(true);
              }}
            />
          )}

          {tab === "requests" && canAdmission && (
            <JoinRequestsView
              state={state}
              isDemo={!isLive}
              onApproveRequest={handleApproveJoinRequest}
              onRejectRequest={(r) => handleSetJoinRequestStatus(r, "rejected")}
              onBlockRequest={(r) => handleSetJoinRequestStatus(r, "blocked")}
              onDeleteRequest={handleDeleteJoinRequest}
              onOpenSettings={() => {
                if (isOwner) setTab("settings");
              }}
            />
          )}

          {tab === "reports" && canReports && (
            <ReportsView
              state={state}
              isOwner={isOwner}
              onAddExpense={(expense) => {
                const payload: Omit<ExpenseRecord, "id"> = {
                  ...expense,
                  createdByName: collectorName,
                  createdById: collectorId,
                };
                if (isLive && supabaseHandlers?.onAddExpense) {
                  supabaseHandlers
                    .onAddExpense(payload)
                    .then((saved) => {
                      setState((prev) =>
                        prev
                          ? {
                              ...prev,
                              expenses: [saved, ...(prev.expenses ?? [])],
                            }
                          : prev
                      );
                      showToast(t.reports.expenseAddedToast);
                    })
                    .catch((err) => {
                      showToast(
                        err instanceof Error ? err.message : t.admin.toastError
                      );
                    });
                  return;
                }
                const localItem: ExpenseRecord = {
                  ...payload,
                  id: generateId("exp"),
                };
                updateState((prev) => ({
                  ...prev,
                  expenses: [localItem, ...(prev.expenses ?? [])],
                }));
                showToast(t.reports.expenseAddedToast);
              }}
              onUpdateExpense={(expense) => {
                if (isLive && supabaseHandlers?.onUpdateExpense) {
                  supabaseHandlers
                    .onUpdateExpense(expense)
                    .then((saved) => {
                      setState((prev) =>
                        prev
                          ? {
                              ...prev,
                              expenses: (prev.expenses ?? []).map((e) =>
                                e.id === saved.id ? saved : e
                              ),
                            }
                          : prev
                      );
                      showToast(t.reports.expenseUpdatedToast);
                    })
                    .catch((err) => {
                      showToast(
                        err instanceof Error ? err.message : t.admin.toastError
                      );
                    });
                  return;
                }
                updateState((prev) => ({
                  ...prev,
                  expenses: (prev.expenses ?? []).map((e) =>
                    e.id === expense.id ? expense : e
                  ),
                }));
                showToast(t.reports.expenseUpdatedToast);
              }}
              onDeleteExpense={(expenseId) => {
                if (isLive && supabaseHandlers?.onDeleteExpense) {
                  supabaseHandlers
                    .onDeleteExpense(expenseId)
                    .then(() => {
                      setState((prev) =>
                        prev
                          ? {
                              ...prev,
                              expenses: (prev.expenses ?? []).filter(
                                (e) => e.id !== expenseId
                              ),
                            }
                          : prev
                      );
                      showToast(t.reports.expenseDeletedToast);
                    })
                    .catch((err) => {
                      showToast(
                        err instanceof Error ? err.message : t.admin.toastError
                      );
                    });
                  return;
                }
                updateState((prev) => ({
                  ...prev,
                  expenses: (prev.expenses ?? []).filter(
                    (e) => e.id !== expenseId
                  ),
                }));
                showToast(t.reports.expenseDeletedToast);
              }}
            />
          )}

          {tab === "settings" && isOwner && (
            <SettingsView
              state={state}
              isDemo={!isLive}
              libraryId={libraryId}
              onUpdateSettings={handleUpdateSettings}
              onOpenImport={isOwner ? () => setImportModalOpen(true) : undefined}
              onAddStaff={handleAddStaff}
              onResendStaffInvite={handleResendStaffInvite}
              onUpdateStaff={handleUpdateStaff}
              onRemoveStaff={handleRemoveStaff}
              subscriptionPlan={subscriptionPlan ?? (isLive ? undefined : "trial")}
              subscriptionSummary={effectiveSubscriptionSummary}
              onOpenPlanPicker={effectiveOpenPlanPicker}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 clean tabs: Home, Seats, Students, Fees, More) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E7E2D9] bg-white/95 pb-safe backdrop-blur-xs md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && !moreOpen;
          return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setTab(item.id);
                }}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition ${
                  active ? "text-teal-800" : "text-[#57534E]"
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-teal-700"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition ${
              isMoreTabActive || moreOpen ? "text-teal-800" : "text-[#57534E]"
            }`}
          >
            {(isMoreTabActive || moreOpen) && (
              <span
                className="absolute top-0 h-0.5 w-8 rounded-full bg-teal-700"
                aria-hidden="true"
              />
            )}
            <IconMore className="h-5 w-5" />
            {pendingJoinCount > 0 && (
              <span className="absolute right-2.5 top-1.5 min-w-[16px] rounded-full bg-[#B45309] px-1 text-center text-[9px] font-bold leading-4 tabular-nums text-white">
                {pendingJoinCount}
              </span>
            )}
            <span>{t.nav.moreShort}</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={t.nav.moreSheetTitle}
        subtitle={t.nav.moreSheetSubtitle}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <HelpHint
            hintKey="more_menu"
            title={lang === "hinglish" ? "More menu me kya hai" : "What's in More"}
            text={
              lang === "hinglish"
                ? "Attendance QR, Join Requests, Enquiry, Reports/Expenses, Settings aur Language toggle sab yahan milenge."
                : "Attendance QR, Join Requests, Enquiry, Reports & Expenses, Settings, and Language toggle are all organized here."
            }
          />
          <div className="space-y-1.5">
            {moreSheetItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              const itemDesc: Record<TabId, string> =
                lang === "hinglish"
                  ? {
                      dashboard: "Overview & alerts",
                      seats: "Hall layout & occupancy",
                      students: "List, edit & portal link",
                      attendance: "QR check-in, hours & streak",
                      fees: "Due list, receipts & claims",
                      requests: "QR form se aayi requests",
                      waiting: "Enquiry register & follow-up",
                      reports: "Collection, expenses & profit",
                      settings: "Library, shifts, staff & QR",
                    }
                  : {
                      dashboard: "Overview & alerts",
                      seats: "Hall layout & occupancy",
                      students: "List, edit & portal links",
                      attendance: "QR check-in, hours & streaks",
                      fees: "Due list, receipts & claims",
                      requests: "Requests from QR join form",
                      waiting: "Enquiry register & follow-up",
                      reports: "Collection, expenses & profit",
                      settings: "Library, shifts, staff & QR",
                    };
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMoreOpen(false);
                  }}
                  className={`flex min-h-[56px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left transition ${
                    active
                      ? "border-[#CCE3DF] bg-[#EEF6F4] text-teal-900"
                      : "border-[#E7E2D9] bg-white text-[#1C1917] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active
                          ? "bg-teal-700 text-white"
                          : "bg-[#FAF7F2] text-teal-800"
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">
                        {item.label}
                      </span>
                      <span className="block truncate text-[11px] font-normal text-[#57534E]">
                        {itemDesc[item.id]}
                      </span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {item.id === "requests" && pendingJoinCount > 0 && (
                      <span className="rounded-full bg-[#B45309] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
                        {pendingJoinCount}
                      </span>
                    )}
                    <IconChevronRight className="h-4 w-4 text-[#57534E]" />
                  </span>
                </button>
              );
            })}

            {isLive && isOwner && onOpenPlanPicker && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenPlanPicker();
                }}
                className="flex min-h-[50px] w-full items-center justify-between rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3.5 text-sm font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
              >
                <span className="flex items-center gap-3">
                  <IconSparkle className="h-5 w-5" />
                  <span>{t.nav.planBilling}</span>
                </span>
                <IconChevronRight className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setSupportOpen(true);
              }}
              className="flex min-h-[50px] w-full items-center justify-between rounded-xl border border-[#E7E2D9] bg-white px-3.5 text-sm font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
            >
              <span className="flex items-center gap-3">
                <IconHelpCircle className="h-5 w-5 text-teal-800" />
                <span>
                  {lang === "hinglish" ? "Support & Help" : "Support & Help"}
                </span>
              </span>
              <IconChevronRight className="h-4 w-4 text-[#57534E]" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t border-[#E7E2D9] pt-3">
            <Link
              href="/"
              onClick={() => setMoreOpen(false)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              <IconHome className="h-4 w-4" />
              {t.common.landingPage}
            </Link>

            {isLive ? (
              onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onLogout();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-[#FDF0F2] px-3 text-xs font-semibold text-[#881337]"
                >
                  <IconLogOut className="h-4 w-4" />
                  {t.common.logout}
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={handleResetDemo}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C]"
              >
                <IconRefresh className="h-4 w-4" />
                {t.common.resetDemo}
              </button>
            )}
          </div>
        </div>
      </Modal>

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

      {/* Post-admission ready WhatsApp Portal Link modal */}
      <Modal
        open={newStudentPortalPrompt !== null}
        onClose={() => setNewStudentPortalPrompt(null)}
        title={
          lang === "hinglish"
            ? "Student Admission Ho Gaya!"
            : "Student Added!"
        }
        subtitle={
          newStudentPortalPrompt
            ? lang === "hinglish"
              ? `${newStudentPortalPrompt.name} ko unka personal portal link WhatsApp par ek baar bhej dein — seat, fee, UPI, study hours aur attendance wahi dikhenge.`
              : `Send ${newStudentPortalPrompt.name} their personal portal link once on WhatsApp — seat, fee, UPI, study hours & attendance auto-update there.`
            : ""
        }
      >
        {newStudentPortalPrompt?.portalToken && (
          <div className="space-y-3">
            <a
              href={buildPortalLinkWhatsAppUrl(
                newStudentPortalPrompt,
                getPortalUrl(newStudentPortalPrompt.portalToken),
                state.settings,
                lang
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setNewStudentPortalPrompt(null)}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <IconWhatsApp className="h-4.5 w-4.5" />
              {lang === "hinglish"
                ? "Portal Link WhatsApp par Bhejein"
                : "Send Portal Link on WhatsApp"}
            </a>
            <button
              type="button"
              onClick={() => setNewStudentPortalPrompt(null)}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white text-xs font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {lang === "hinglish" ? "Baad me" : "Later"}
            </button>
          </div>
        )}
      </Modal>

      {/* Bulk Import Modal */}
      <StudentImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        settings={state.settings}
        existingStudents={state.students}
        isDemo={!isLive}
        onImport={handleBulkImportStudents}
      />

      {/* In-app Support Modal (accessible from More menu) */}
      <Modal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title={lang === "hinglish" ? "Support & Help" : "Support & Help"}
        subtitle={
          lang === "hinglish"
            ? "Gps Labs team se seedha sampark karein"
            : "Reach the Gps Labs team directly"
        }
      >
        <SupportCard
          libraryName={state.settings.libraryName}
          userEmail={userEmail}
          compact
          onOpenBilling={
            isLive && isOwner && onOpenPlanPicker
              ? () => {
                  setSupportOpen(false);
                  onOpenPlanPicker();
                }
              : undefined
          }
          showFaqs
        />
      </Modal>

      {/* Demo Plan & Renewal Modal */}
      {!isLive && (
        <Modal
          open={demoPlanOpen}
          onClose={() => setDemoPlanOpen(false)}
          title={lang === "hinglish" ? "Plan aur Renew (Demo Preview)" : "Plan & Renewal (Demo Preview)"}
          subtitle={
            lang === "hinglish"
              ? "11 din free trial bacha · UPI se instant renew steps"
              : "11 days free trial left · Simple UPI renewal steps"
          }
          maxWidthClass="max-w-lg"
        >
          <PlanPicker
            libraryName={state.settings.libraryName}
            summary={demoSubscriptionSummary}
          />
        </Modal>
      )}

      {/* In-app Reset Demo Confirmation Modal */}
      {!isLive && (
        <Modal
          open={resetConfirmOpen}
          onClose={() => setResetConfirmOpen(false)}
          title={t.common.resetDemo}
          subtitle={
            lang === "hinglish"
              ? "Ye action demo data ko seed state par wapas le jayega."
              : "This will restore the demo data back to its initial seed state."
          }
          maxWidthClass="max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-[#44403C]">
              {t.appShell.resetConfirm}
            </p>
            <div className="flex items-center justify-end gap-2.5 border-t border-[#E7E2D9] pt-3">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="min-h-[42px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={confirmResetDemo}
                className="min-h-[42px] rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white transition hover:bg-rose-800"
              >
                {t.common.resetDemo}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full bg-[#1C1917] px-4 py-2.5 text-xs font-semibold text-white shadow-lg md:bottom-6"
        >
          <IconCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
