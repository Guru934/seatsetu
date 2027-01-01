"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconCheck,
  IconPlus,
  IconSparkle,
  IconTrash,
  IconUpload,
} from "@/components/Icons";
import { WEEKDAY_NAMES } from "@/lib/attendance";
import { SubscriptionSummary } from "@/lib/subscription";
import { getNextAvailableSeatStart } from "@/lib/layout";
import {
  getDisabledSeatsCount,
  getStudentsInShift,
  getTotalSeats,
} from "@/lib/seat-utils";
import { generateId } from "@/lib/store";
import {
  ALL_SHIFT_IDS,
  AppState,
  Block,
  LibrarySettings,
  SHIFT_LABELS,
  Shift,
  ShiftConfig,
  StaffMember,
  StaffPermissions,
  Student,
  SubscriptionPlan,
} from "@/lib/types";
import { SupportCard } from "@/components/SupportCard";
import { AttendanceQrCard } from "./AttendanceQrCard";
import { BlockEditorCard } from "./BlockEditorCard";
import { BulkLayoutWizard } from "./BulkLayoutWizard";
import { NoticeBoardCard } from "./NoticeBoardCard";
import { NotificationsCard } from "./NotificationsCard";
import { QrPosterCard } from "./QrPosterCard";
import { StaffManagementCard } from "./StaffManagementCard";
import { WhatsAppTemplateCard } from "./WhatsAppTemplateCard";

interface SettingsViewProps {
  state: AppState;
  isDemo?: boolean;
  libraryId?: string;
  onUpdateSettings: (next: LibrarySettings, toastMessage?: string) => void;
  onAddStaff?: (input: {
    name: string;
    email: string;
    permissions: StaffPermissions;
  }) => Promise<{ ok: boolean; emailSent: boolean; staff?: StaffMember; error?: string }>;
  onResendStaffInvite?: (
    staff: StaffMember
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateStaff?: (
    staffId: string,
    patch: { permissions?: StaffPermissions; status?: "active" | "disabled" }
  ) => void;
  onRemoveStaff?: (staff: StaffMember) => void;
  subscriptionPlan?: SubscriptionPlan;
  subscriptionSummary?: SubscriptionSummary | null;
  onOpenPlanPicker?: () => void;
  onOpenImport?: () => void;
}

const DEFAULT_SHIFT_PRESETS: Record<Shift, ShiftConfig> = {
  morning: {
    id: "morning",
    name: "Morning",
    startTime: "06:00",
    endTime: "12:00",
    defaultFee: 600,
  },
  evening: {
    id: "evening",
    name: "Evening",
    startTime: "12:00",
    endTime: "18:00",
    defaultFee: 600,
  },
  full_day: {
    id: "full_day",
    name: "Full Day",
    startTime: "06:00",
    endTime: "22:00",
    defaultFee: 1000,
  },
};

export function SettingsView({
  state,
  isDemo = false,
  libraryId,
  onUpdateSettings,
  onAddStaff,
  onResendStaffInvite,
  onUpdateStaff,
  onRemoveStaff,
  subscriptionPlan,
  subscriptionSummary,
  onOpenPlanPicker,
  onOpenImport,
}: SettingsViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students } = state;

  const [libraryName, setLibraryName] = useState(settings.libraryName);
  const [area, setArea] = useState(settings.area);
  const [city, setCity] = useState(settings.city ?? "Patna");
  const [ownerName, setOwnerName] = useState(settings.ownerName ?? "");
  const [ownerPhone, setOwnerPhone] = useState(settings.ownerPhone);
  const [upiId, setUpiId] = useState(settings.upiId);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    settings.googleReviewUrl ?? ""
  );
  const [reportDay, setReportDay] = useState(settings.reportDay ?? 0);
  const [profileSaved, setProfileSaved] = useState(false);

  const [showAddBlock, setShowAddBlock] = useState(false);
  const [showBulkWizard, setShowBulkWizard] = useState(false);
  const [newBlockName, setNewBlockName] = useState("");
  const [newBlockPrefix, setNewBlockPrefix] = useState("B-");
  const [newBlockStart, setNewBlockStart] = useState("1");
  const [newBlockCount, setNewBlockCount] = useState("20");
  const [newBlockPerRow, setNewBlockPerRow] = useState("5");
  const [newBlockError, setNewBlockError] = useState<string | null>(null);

  const [shiftDrafts, setShiftDrafts] = useState<ShiftConfig[]>(settings.shifts);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [shiftAffected, setShiftAffected] = useState<Student[]>([]);
  const [shiftsSaved, setShiftsSaved] = useState(false);

  const [showAddShift, setShowAddShift] = useState(false);
  const [newShiftName, setNewShiftName] = useState("");
  const [newShiftStart, setNewShiftStart] = useState("18:00");
  const [newShiftEnd, setNewShiftEnd] = useState("23:00");
  const [newShiftFee, setNewShiftFee] = useState("500");

  useEffect(() => {
    setLibraryName(settings.libraryName);
    setArea(settings.area);
    setCity(settings.city ?? "Patna");
    setOwnerName(settings.ownerName ?? "");
    setOwnerPhone(settings.ownerPhone);
    setUpiId(settings.upiId);
    setGoogleReviewUrl(settings.googleReviewUrl ?? "");
    setReportDay(settings.reportDay ?? 0);
    setShiftDrafts(settings.shifts);
  }, [settings]);

  const totalSeats = getTotalSeats(settings);
  const disabledSeats = getDisabledSeatsCount(settings);
  const missingShifts = ALL_SHIFT_IDS.filter(
    (id) => !settings.shifts.some((s) => s.id === id)
  );

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    onUpdateSettings(
      {
        ...settings,
        libraryName: libraryName.trim() || settings.libraryName,
        area: area.trim(),
        city: city.trim() || "Patna",
        ownerName: ownerName.trim() || undefined,
        ownerPhone: ownerPhone.replace(/\D/g, "").slice(-10),
        upiId: upiId.trim(),
        googleReviewUrl: googleReviewUrl.trim() || undefined,
        reportDay,
      },
      t.settings.profileSavedToast
    );
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2000);
  }

  function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    setNewBlockError(null);
    const trimmed = newBlockName.trim();
    const start = Math.floor(Number(newBlockStart));
    const count = Math.floor(Number(newBlockCount));
    const perRow = Math.floor(Number(newBlockPerRow));

    if (!trimmed) {
      setNewBlockError(t.settings.errBlockName);
      return;
    }
    if (!Number.isFinite(start) || start < 1) {
      setNewBlockError(t.settings.errStartNum);
      return;
    }
    if (!Number.isFinite(count) || count < 1 || count > 300) {
      setNewBlockError(t.settings.errSeatCount);
      return;
    }
    if (!Number.isFinite(perRow) || perRow < 1 || perRow > 20) {
      setNewBlockError(t.settings.errPerRow);
      return;
    }

    const newBlock: Block = {
      id: generateId("block"),
      name: trimmed,
      seatPrefix: newBlockPrefix.trim(),
      seatStart: start,
      seatCount: count,
      seatsPerRow: perRow,
      disabledSeats: [],
    };
    onUpdateSettings(
      { ...settings, blocks: [...settings.blocks, newBlock] },
      t.settings.blockAddedToast(trimmed, count)
    );
    setNewBlockName("");
    setShowAddBlock(false);
  }

  function handleSaveBlock(updated: Block) {
    onUpdateSettings(
      {
        ...settings,
        blocks: settings.blocks.map((b) => (b.id === updated.id ? updated : b)),
      },
      t.settings.blockSavedToast(updated.name)
    );
  }

  function handleDeleteBlock(blockId: string) {
    const target = settings.blocks.find((b) => b.id === blockId);
    onUpdateSettings(
      {
        ...settings,
        blocks: settings.blocks.filter((b) => b.id !== blockId),
      },
      target ? t.settings.blockDeletedToast(target.name) : undefined
    );
  }

  function handleToggleSeatDisabled(blockId: string, seatNumber: number) {
    const updatedBlocks = settings.blocks.map((b) => {
      if (b.id !== blockId) return b;
      const exists = b.disabledSeats.includes(seatNumber);
      return {
        ...b,
        disabledSeats: exists
          ? b.disabledSeats.filter((n) => n !== seatNumber)
          : [...b.disabledSeats, seatNumber].sort((a, c) => a - c),
      };
    });
    onUpdateSettings({ ...settings, blocks: updatedBlocks });
  }

  function updateShiftDraft(
    shiftId: Shift,
    patch: Partial<Omit<ShiftConfig, "id">>
  ) {
    setShiftDrafts((prev) =>
      prev.map((s) => (s.id === shiftId ? { ...s, ...patch } : s))
    );
  }

  function handleSaveShifts(e: React.FormEvent) {
    e.preventDefault();
    setShiftError(null);
    setShiftAffected([]);

    for (const s of shiftDrafts) {
      if (!s.name.trim()) {
        setShiftError(t.settings.errShiftName);
        return;
      }
      if (!Number.isFinite(s.defaultFee) || s.defaultFee <= 0) {
        setShiftError(t.settings.errShiftFee(s.name));
        return;
      }
    }

    onUpdateSettings(
      {
        ...settings,
        shifts: shiftDrafts.map((s) => ({
          ...s,
          name: s.name.trim(),
          defaultFee: Math.round(s.defaultFee),
        })),
      },
      t.settings.shiftsSavedToast
    );
    setShiftsSaved(true);
    window.setTimeout(() => setShiftsSaved(false), 2000);
  }

  function makeCustomShiftId(name: string): string {
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24);
    const base = slug ? `s_${slug}` : "s_shift";
    const existingIds = new Set(settings.shifts.map((s) => s.id));
    if (!existingIds.has(base)) return base;
    let i = 2;
    while (existingIds.has(`${base}_${i}`)) i += 1;
    return `${base}_${i}`;
  }

  function handleAddCustomShift() {
    setShiftError(null);
    setShiftAffected([]);
    const trimmed = newShiftName.trim();
    const fee = Math.round(Number(newShiftFee));

    if (!trimmed) {
      setShiftError(t.settings.errShiftName);
      return;
    }
    if (!Number.isFinite(fee) || fee <= 0) {
      setShiftError(t.settings.errShiftFee(trimmed));
      return;
    }
    const nameExists = settings.shifts.some(
      (s) => s.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (nameExists) {
      setShiftError(
        lang === "hinglish"
          ? `"${trimmed}" naam ki shift pehle se maujood hai.`
          : `A shift named "${trimmed}" already exists.`
      );
      return;
    }

    const created: ShiftConfig = {
      id: makeCustomShiftId(trimmed),
      name: trimmed,
      startTime: newShiftStart || "18:00",
      endTime: newShiftEnd || "23:00",
      defaultFee: fee,
    };

    onUpdateSettings(
      { ...settings, shifts: [...settings.shifts, created] },
      t.settings.shiftAddedToast(created.name)
    );
    setNewShiftName("");
    setNewShiftStart("18:00");
    setNewShiftEnd("23:00");
    setNewShiftFee("500");
    setShowAddShift(false);
  }

  function handleDeleteShift(shiftId: Shift) {
    setShiftError(null);
    setShiftAffected([]);
    if (settings.shifts.length <= 1) {
      setShiftError(t.settings.errMinShift);
      return;
    }
    const affected = getStudentsInShift(students, shiftId);
    if (affected.length > 0) {
      setShiftAffected(affected);
      setShiftError(t.settings.errShiftHasStudents(affected.length));
      return;
    }
    const targetName =
      settings.shifts.find((s) => s.id === shiftId)?.name ??
      SHIFT_LABELS[shiftId] ??
      shiftId;
    onUpdateSettings(
      { ...settings, shifts: settings.shifts.filter((s) => s.id !== shiftId) },
      t.settings.shiftRemovedToast(targetName)
    );
  }

  function handleRestoreShift(shiftId: Shift) {
    onUpdateSettings(
      {
        ...settings,
        shifts: [...settings.shifts, DEFAULT_SHIFT_PRESETS[shiftId]],
      },
      t.settings.shiftAddedToast(DEFAULT_SHIFT_PRESETS[shiftId].name)
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
          {t.settings.title}
        </h1>
        <p className="mt-0.5 text-sm text-[#57534E]">{t.settings.subtitle}</p>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold text-[#57534E] sm:text-xs">
            {t.settings.statBlocks}
          </p>
          <p className="font-display mt-1 text-xl font-semibold text-[#1C1917] sm:text-2xl">
            {settings.blocks.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold text-[#57534E] sm:text-xs">
            {t.settings.statSeats}
          </p>
          <p className="font-display mt-1 text-xl font-semibold text-teal-800 sm:text-2xl">
            {totalSeats}
            {disabledSeats > 0 && (
              <span className="ml-1.5 font-sans text-xs font-medium text-[#57534E]">
                ({disabledSeats} {t.common.blocked})
              </span>
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold text-[#57534E] sm:text-xs">
            {t.settings.statShifts}
          </p>
          <p className="font-display mt-1 text-xl font-semibold text-[#1C1917] sm:text-2xl">
            {settings.shifts.length}
          </p>
        </div>
      </div>

      {/* Plan & Subscription (live mode only) */}
      {subscriptionSummary && onOpenPlanPicker && (
        <section
          className={`rounded-2xl border p-4 sm:p-5 ${
            subscriptionSummary.isExpiringSoon
              ? "border-[#F3DFB6] bg-[#FEF6E4]"
              : subscriptionSummary.status === "active"
              ? "border-emerald-200 bg-[#EFFAF5]"
              : "border-[#CCE3DF] bg-[#EEF6F4]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <IconSparkle className="h-4 w-4 text-teal-800" />
                <h2 className="text-base font-semibold text-[#1C1917]">
                  {t.settings.planTitle}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    subscriptionSummary.status === "active"
                      ? "bg-[#065F46] text-white"
                      : subscriptionSummary.isExpiringSoon
                      ? "bg-[#B45309] text-white"
                      : "bg-teal-700 text-white"
                  }`}
                >
                  {subscriptionPlan === "standard" ||
                  subscriptionPlan === "pro" ||
                  subscriptionPlan === "basic"
                    ? "SeatSetu"
                    : t.settings.planFreeTrial}
                </span>
              </div>
              <p className="text-xs text-[#44403C]">
                {subscriptionSummary.status === "trial"
                  ? t.settings.planTrialDesc(
                      t.common.daysLeft(subscriptionSummary.daysRemaining),
                      subscriptionSummary.formattedExpiry
                    )
                  : subscriptionSummary.status === "active"
                  ? t.settings.planActiveDesc(
                      t.common.daysLeft(subscriptionSummary.daysRemaining),
                      subscriptionSummary.formattedExpiry
                    )
                  : t.settings.planExpiredDesc}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px] font-medium text-[#57534E]">
                {subscriptionSummary.formattedExpiry && (
                  <span>
                    {lang === "hinglish"
                      ? `Khatam hone ki date: ${subscriptionSummary.formattedExpiry}`
                      : `Valid until: ${subscriptionSummary.formattedExpiry}`}
                  </span>
                )}
                {subscriptionSummary.status === "trial" && (
                  <span>
                    {lang === "hinglish"
                      ? `Trial bacha: ${subscriptionSummary.daysRemaining} din`
                      : `Trial remaining: ${subscriptionSummary.daysRemaining} day(s)`}
                  </span>
                )}
                <span>
                  {lang === "hinglish"
                    ? "Renew: UPI pay → activation"
                    : "Renew: UPI pay → activation"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPlanPicker}
              className="min-h-[40px] shrink-0 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {subscriptionSummary.status === "active"
                ? subscriptionPlan === "pro"
                  ? t.settings.planRenewBtn
                  : t.settings.planUpgradeBtn
                : t.settings.planChooseBtn}
            </button>
          </div>
        </section>
      )}

      {/* Library Details */}
      <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-[#1C1917]">
          {t.settings.profileTitle}
        </h2>
        <p className="text-xs text-[#57534E]">{t.settings.profileSub}</p>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.settings.libraryName}
              </label>
              <input
                type="text"
                value={libraryName}
                onChange={(e) => setLibraryName(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.settings.area}
              </label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.settings.ownerName}
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.settings.ownerPhone}
              </label>
              <input
                type="tel"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.settings.upiId}
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder={t.settings.upiPlaceholder}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {lang === "hinglish"
                  ? "Weekly Report Reminder Day"
                  : "Weekly Report Reminder Day"}
              </label>
              <select
                value={reportDay}
                onChange={(e) => setReportDay(Number(e.target.value))}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              >
                {WEEKDAY_NAMES[lang].map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {lang === "hinglish"
                  ? "Google Review Link (optional)"
                  : "Google Review Link (optional)"}
              </label>
              <input
                type="url"
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                placeholder="https://g.page/r/.../review"
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
              <p className="mt-1 text-[11px] text-[#78716C]">
                {lang === "hinglish"
                  ? "Khaali chhodein to student portal aur receipt par nahi dikhega."
                  : "Leave blank to hide review links on the portal & receipts."}
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {profileSaved ? (
                <>
                  <IconCheck className="h-4 w-4" />
                  {t.common.saved}
                </>
              ) : (
                t.settings.saveProfile
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Owner Notice Board for Student Portal */}
      <NoticeBoardCard
        settings={settings}
        onUpdateSettings={onUpdateSettings}
      />

      {/* Notifications & PWA Install */}
      <NotificationsCard isDemo={isDemo} libraryId={libraryId} />

      {/* Staff & Permissions (Owner-only) */}
      {onAddStaff && onUpdateStaff && onRemoveStaff && (
        <StaffManagementCard
          staff={state.staff ?? []}
          onAddStaff={onAddStaff}
          onResendInvite={onResendStaffInvite}
          onUpdateStaff={onUpdateStaff}
          onRemoveStaff={onRemoveStaff}
        />
      )}

      {/* QR Poster for student self-registration */}
      <QrPosterCard settings={settings} isDemo={isDemo} />

      {/* Static Attendance QR Poster + optional regenerate */}
      <AttendanceQrCard
        settings={settings}
        libraryId={libraryId}
        isDemo={isDemo}
        onUpdateSettings={onUpdateSettings}
        showRegenerate
      />

      {/* WhatsApp Reminder Template */}
      <WhatsAppTemplateCard
        settings={settings}
        sampleStudent={students[0]}
        onSaveTemplate={(whatsappTemplate) =>
          onUpdateSettings(
            { ...settings, whatsappTemplate },
            t.settings.waSavedToast
          )
        }
      />

      {/* Blocks / Halls */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.settings.blocksTitle}
            </h2>
            <p className="text-xs text-[#57534E]">{t.settings.blocksSub}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddBlock(false);
                setShowBulkWizard((v) => !v);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <IconSparkle className="h-4 w-4" />
              {t.layout.bulkWizardBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBulkWizard(false);
                setNewBlockError(null);
                setShowAddBlock((v) => !v);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
            >
              <IconPlus className="h-4 w-4" />
              {t.settings.addBlockBtn}
            </button>
          </div>
        </div>

        {showBulkWizard && (
          <BulkLayoutWizard
            defaultHallName={`Hall ${String.fromCharCode(65 + settings.blocks.length)}`}
            defaultSeatStart={getNextAvailableSeatStart(settings)}
            onGenerate={(newBlock) => {
              onUpdateSettings(
                { ...settings, blocks: [...settings.blocks, newBlock] },
                t.settings.blockAddedToast(newBlock.name, newBlock.seatCount)
              );
              setShowBulkWizard(false);
            }}
            onCancel={() => setShowBulkWizard(false)}
          />
        )}

        {showAddBlock && (
          <form
            onSubmit={handleAddBlock}
            className="space-y-3 rounded-2xl border-2 border-dashed border-[#8CB8B2] bg-[#EEF6F4]/60 p-4"
          >
            <p className="text-sm font-semibold text-[#134E4A]">
              {t.settings.newBlockTitle}
            </p>
            {newBlockError && (
              <p className="rounded-lg bg-[#FDF0F2] px-3 py-2 text-xs font-medium text-[#881337]">
                {newBlockError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.blockName}
                </label>
                <input
                  type="text"
                  value={newBlockName}
                  onChange={(e) => setNewBlockName(e.target.value)}
                  placeholder={t.settings.blockNamePlaceholder}
                  className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.prefix}
                </label>
                <input
                  type="text"
                  value={newBlockPrefix}
                  onChange={(e) => setNewBlockPrefix(e.target.value)}
                  placeholder="B-"
                  className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.startNum}
                </label>
                <input
                  type="number"
                  min={1}
                  value={newBlockStart}
                  onChange={(e) => setNewBlockStart(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.seatCount}
                </label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={newBlockCount}
                  onChange={(e) => setNewBlockCount(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="w-36">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.perRow}
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={newBlockPerRow}
                  onChange={(e) => setNewBlockPerRow(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddBlock(false)}
                  className="min-h-[40px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  {t.settings.createBlock}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="space-y-4">
          {settings.blocks.map((block) => (
            <BlockEditorCard
              key={block.id}
              block={block}
              students={students}
              canDelete={settings.blocks.length > 1}
              onSaveBlock={handleSaveBlock}
              onDeleteBlock={handleDeleteBlock}
              onToggleSeatDisabled={handleToggleSeatDisabled}
            />
          ))}
        </div>
      </section>

      {/* Shifts & Default Fees */}
      <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.settings.shiftsTitle}
            </h2>
            <p className="text-xs text-[#57534E]">{t.settings.shiftsSub}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {missingShifts.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleRestoreShift(id)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CCE3DF] bg-[#EEF6F4] px-2.5 text-xs font-semibold text-[#115E59] hover:bg-[#dcece9]"
              >
                <IconPlus className="h-3 w-3" />
                {t.settings.addShiftBtn(SHIFT_LABELS[id])}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setShiftError(null);
                setShiftAffected([]);
                setShowAddShift((v) => !v);
              }}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <IconPlus className="h-3.5 w-3.5" />
              {lang === "hinglish" ? "Shift jodein" : "Add shift"}
            </button>
          </div>
        </div>

        {showAddShift && (
          <div className="mt-4 space-y-3 rounded-xl border-2 border-dashed border-[#8CB8B2] bg-[#EEF6F4]/60 p-3.5">
            <p className="text-xs font-semibold text-[#134E4A]">
              {lang === "hinglish"
                ? "Nayi shift banayein (jaise Afternoon, Night)"
                : "Create new shift (e.g. Afternoon, Night)"}
            </p>
            <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-12">
              <div className="col-span-2 sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftName}
                </label>
                <input
                  type="text"
                  value={newShiftName}
                  onChange={(e) => setNewShiftName(e.target.value)}
                  placeholder={lang === "hinglish" ? "Jaise Night" : "e.g. Night"}
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftStart}
                </label>
                <input
                  type="time"
                  value={newShiftStart}
                  onChange={(e) => setNewShiftStart(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftEnd}
                </label>
                <input
                  type="time"
                  value={newShiftEnd}
                  onChange={(e) => setNewShiftEnd(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="col-span-2 sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftDefaultFee}
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={newShiftFee}
                  onChange={(e) => setNewShiftFee(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-sm outline-none focus:border-teal-700"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddShift(false);
                  setShiftError(null);
                }}
                className="min-h-[38px] rounded-lg border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#44403C]"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleAddCustomShift}
                className="min-h-[38px] rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
              >
                {lang === "hinglish" ? "Shift add karein" : "Create shift"}
              </button>
            </div>
          </div>
        )}

        {shiftError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-[#FDF0F2] p-3 text-xs text-[#881337]">
            <div className="flex items-start gap-2 font-semibold">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span>{shiftError}</span>
            </div>
            {shiftAffected.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-6 text-[#9F1239]">
                {shiftAffected.map((st) => (
                  <li key={st.id}>
                    <span className="font-semibold">{st.name}</span> (
                    {t.common.seat} #{st.seatNumber})
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form onSubmit={handleSaveShifts} className="mt-4 space-y-3">
          {shiftDrafts.map((sh) => (
            <div
              key={sh.id}
              className="grid grid-cols-2 items-end gap-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3 sm:grid-cols-12"
            >
              <div className="col-span-2 sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftName}
                </label>
                <input
                  type="text"
                  value={sh.name}
                  onChange={(e) =>
                    updateShiftDraft(sh.id, { name: e.target.value })
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftStart}
                </label>
                <input
                  type="time"
                  value={sh.startTime}
                  onChange={(e) =>
                    updateShiftDraft(sh.id, { startTime: e.target.value })
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftEnd}
                </label>
                <input
                  type="time"
                  value={sh.endTime}
                  onChange={(e) =>
                    updateShiftDraft(sh.id, { endTime: e.target.value })
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.settings.shiftDefaultFee}
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={sh.defaultFee}
                  onChange={(e) =>
                    updateShiftDraft(sh.id, {
                      defaultFee: Number(e.target.value),
                    })
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-sm outline-none focus:border-teal-700"
                />
              </div>
              <div className="flex justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => handleDeleteShift(sh.id)}
                  title={`${t.common.delete} ${sh.name}`}
                  aria-label={`${t.common.delete} ${sh.name}`}
                  className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-700 transition hover:bg-[#FDF0F2]"
                >
                  <IconTrash className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {shiftsSaved ? (
                <>
                  <IconCheck className="h-4 w-4" />
                  {t.common.saved}
                </>
              ) : (
                t.settings.saveShifts
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Bulk Import Existing Students Card */}
      {onOpenImport && (
        <section className="rounded-2xl border border-[#E7E2D9] bg-white p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">
                {lang === "hinglish"
                  ? "Purane students import karein"
                  : "Import Existing Students"}
              </h2>
              <p className="mt-0.5 text-xs text-[#57534E]">
                {lang === "hinglish"
                  ? "CSV file upload karein ya Excel se copy-paste karke 50–100 purane students ek saath daalein."
                  : "Upload a CSV or paste from Excel to add 50–100 existing students at once."}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <IconUpload className="h-4 w-4" />
              {lang === "hinglish"
                ? "Purane students import karo"
                : "Bulk Import Students"}
            </button>
          </div>
        </section>
      )}

      {/* In-app Support & Help */}
      <SupportCard
        libraryName={settings.libraryName}
        onOpenBilling={onOpenPlanPicker}
        showFaqs
      />
    </div>
  );
}
