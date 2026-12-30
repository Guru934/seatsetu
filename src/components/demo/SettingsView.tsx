"use client";

import React, { useEffect, useState } from "react";
import { IconAlert, IconCheck, IconPlus, IconSparkle, IconTrash } from "@/components/Icons";
import { SubscriptionSummary } from "@/lib/subscription";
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
  Student,
  SubscriptionPlan,
} from "@/lib/types";
import { BlockEditorCard } from "./BlockEditorCard";
import { WhatsAppTemplateCard } from "./WhatsAppTemplateCard";

interface SettingsViewProps {
  state: AppState;
  onUpdateSettings: (next: LibrarySettings, toastMessage?: string) => void;
  subscriptionPlan?: SubscriptionPlan;
  subscriptionSummary?: SubscriptionSummary | null;
  onOpenPlanPicker?: () => void;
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
  onUpdateSettings,
  subscriptionPlan,
  subscriptionSummary,
  onOpenPlanPicker,
}: SettingsViewProps) {
  const { settings, students } = state;

  // Library profile form
  const [libraryName, setLibraryName] = useState(settings.libraryName);
  const [area, setArea] = useState(settings.area);
  const [city, setCity] = useState(settings.city ?? "Patna");
  const [ownerName, setOwnerName] = useState(settings.ownerName ?? "");
  const [ownerPhone, setOwnerPhone] = useState(settings.ownerPhone);
  const [upiId, setUpiId] = useState(settings.upiId);
  const [profileSaved, setProfileSaved] = useState(false);

  // Add new block form
  const [showAddBlock, setShowAddBlock] = useState(false);
  const [newBlockName, setNewBlockName] = useState("");
  const [newBlockPrefix, setNewBlockPrefix] = useState("B-");
  const [newBlockStart, setNewBlockStart] = useState("1");
  const [newBlockCount, setNewBlockCount] = useState("20");
  const [newBlockPerRow, setNewBlockPerRow] = useState("5");
  const [newBlockError, setNewBlockError] = useState<string | null>(null);

  // Shifts draft state
  const [shiftDrafts, setShiftDrafts] = useState<ShiftConfig[]>(settings.shifts);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [shiftAffected, setShiftAffected] = useState<Student[]>([]);
  const [shiftsSaved, setShiftsSaved] = useState(false);

  useEffect(() => {
    setLibraryName(settings.libraryName);
    setArea(settings.area);
    setCity(settings.city ?? "Patna");
    setOwnerName(settings.ownerName ?? "");
    setOwnerPhone(settings.ownerPhone);
    setUpiId(settings.upiId);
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
      },
      "Library details save ho gayi."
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
      setNewBlockError("Block ka naam daalein (e.g. AC Hall).");
      return;
    }
    if (!Number.isFinite(start) || start < 1) {
      setNewBlockError("Start number 1 ya usse bada hona chahiye.");
      return;
    }
    if (!Number.isFinite(count) || count < 1 || count > 300) {
      setNewBlockError("Seat count 1 se 300 ke beech hona chahiye.");
      return;
    }
    if (!Number.isFinite(perRow) || perRow < 1 || perRow > 20) {
      setNewBlockError("Seats per row 1 se 20 ke beech hona chahiye.");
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
      `Block "${trimmed}" add ho gaya (${count} seats).`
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
      `Block "${updated.name}" update ho gaya.`
    );
  }

  function handleDeleteBlock(blockId: string) {
    const target = settings.blocks.find((b) => b.id === blockId);
    onUpdateSettings(
      {
        ...settings,
        blocks: settings.blocks.filter((b) => b.id !== blockId),
      },
      target ? `Block "${target.name}" delete ho gaya.` : "Block delete ho gaya."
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
        setShiftError("Har shift ka naam hona zaroori hai.");
        return;
      }
      if (!Number.isFinite(s.defaultFee) || s.defaultFee <= 0) {
        setShiftError(`${s.name} ki default fee valid amount honi chahiye.`);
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
      "Shifts & default fees save ho gayi."
    );
    setShiftsSaved(true);
    window.setTimeout(() => setShiftsSaved(false), 2000);
  }

  function handleDeleteShift(shiftId: Shift) {
    setShiftError(null);
    setShiftAffected([]);
    if (settings.shifts.length <= 1) {
      setShiftError("Kam se kam 1 shift active rehni chahiye.");
      return;
    }
    const affected = getStudentsInShift(students, shiftId);
    if (affected.length > 0) {
      setShiftAffected(affected);
      setShiftError(
        `Is shift me ${affected.length} students hain. Delete karne se pehle unki shift change karein:`
      );
      return;
    }
    onUpdateSettings(
      { ...settings, shifts: settings.shifts.filter((s) => s.id !== shiftId) },
      `${SHIFT_LABELS[shiftId]} shift remove ho gayi.`
    );
  }

  function handleRestoreShift(shiftId: Shift) {
    onUpdateSettings(
      {
        ...settings,
        shifts: [...settings.shifts, DEFAULT_SHIFT_PRESETS[shiftId]],
      },
      `${DEFAULT_SHIFT_PRESETS[shiftId].name} shift add ho gayi.`
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Library Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Apni library ke hisaab se halls/blocks, seats, disabled seats aur shifts set karein
        </p>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Blocks / Halls</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">
            {settings.blocks.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Seats</p>
          <p className="mt-1 text-xl font-extrabold text-teal-700">
            {totalSeats}
            {disabledSeats > 0 && (
              <span className="ml-1.5 text-xs font-medium text-slate-500">
                ({disabledSeats} blocked)
              </span>
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Active Shifts</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">
            {settings.shifts.length}
          </p>
        </div>
      </div>

      {/* Plan & Subscription (live mode only) */}
      {subscriptionSummary && onOpenPlanPicker && (
        <section
          className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
            subscriptionSummary.isExpiringSoon
              ? "border-amber-300 bg-amber-50"
              : subscriptionSummary.status === "active"
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-teal-200 bg-teal-50/70"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <IconSparkle className="h-4 w-4 text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Plan & Subscription
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    subscriptionSummary.status === "active"
                      ? "bg-emerald-600 text-white"
                      : subscriptionSummary.isExpiringSoon
                        ? "bg-amber-500 text-white"
                        : "bg-teal-700 text-white"
                  }`}
                >
                  {subscriptionPlan === "pro"
                    ? "Pro Plan"
                    : subscriptionPlan === "basic"
                      ? "Basic Plan"
                      : "Free Trial"}
                </span>
              </div>
              <p className="text-xs text-slate-700">
                {subscriptionSummary.status === "trial" ? (
                  <>
                    <strong>
                      {subscriptionSummary.daysRemaining === 1
                        ? "1 din bacha hai"
                        : `${subscriptionSummary.daysRemaining} din bache hain`}
                    </strong>
                    {subscriptionSummary.formattedExpiry
                      ? ` (${subscriptionSummary.formattedExpiry} tak)`
                      : ""}
                    . Upgrade karne par bache trial din paid period me add ho
                    jayenge.
                  </>
                ) : subscriptionSummary.status === "active" ? (
                  <>
                    Active —{" "}
                    <strong>
                      {subscriptionSummary.daysRemaining === 1
                        ? "1 din bacha hai"
                        : `${subscriptionSummary.daysRemaining} din bache hain`}
                    </strong>
                    {subscriptionSummary.formattedExpiry
                      ? ` (${subscriptionSummary.formattedExpiry} tak)`
                      : ""}
                    .
                  </>
                ) : (
                  "Aapka plan expire ho chuka hai."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPlanPicker}
              className="shrink-0 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800"
            >
              {subscriptionSummary.status === "active"
                ? subscriptionPlan === "pro"
                  ? "Renew karein"
                  : "Renew / Upgrade karein"
                : "Plan lein / Upgrade karein"}
            </button>
          </div>
        </section>
      )}

      {/* Library Details */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold text-slate-900">Library Details</h2>
        <p className="text-xs text-slate-500">
          Ye details dashboard aur WhatsApp fee reminders me use hoti hain
        </p>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Library Name
              </label>
              <input
                type="text"
                value={libraryName}
                onChange={(e) => setLibraryName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Area / Locality
              </label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Owner Name
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Owner Phone
              </label>
              <input
                type="tel"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                UPI ID (for reminders)
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@upi"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {profileSaved ? (
                <>
                  <IconCheck className="h-4 w-4" />
                  Saved
                </>
              ) : (
                "Save Library Details"
              )}
            </button>
          </div>
        </form>
      </section>

      {/* WhatsApp Reminder Template */}
      <WhatsAppTemplateCard
        settings={settings}
        sampleStudent={students[0]}
        onSaveTemplate={(whatsappTemplate) =>
          onUpdateSettings(
            { ...settings, whatsappTemplate },
            "WhatsApp reminder template save ho gaya."
          )
        }
      />

      {/* Blocks / Halls */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Blocks / Halls & Seats
            </h2>
            <p className="text-xs text-slate-500">
              Alag halls banayein (e.g. Hall A, AC Hall), prefix aur grid columns set karein
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewBlockError(null);
              setShowAddBlock((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            <IconPlus className="h-4 w-4" />
            Add Block
          </button>
        </div>

        {showAddBlock && (
          <form
            onSubmit={handleAddBlock}
            className="rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50/50 p-4 space-y-3"
          >
            <p className="text-sm font-bold text-teal-950">Naya Block / Hall Add Karein</p>
            {newBlockError && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {newBlockError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Block Name
                </label>
                <input
                  type="text"
                  value={newBlockName}
                  onChange={(e) => setNewBlockName(e.target.value)}
                  placeholder="e.g. AC Hall"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Prefix
                </label>
                <input
                  type="text"
                  value={newBlockPrefix}
                  onChange={(e) => setNewBlockPrefix(e.target.value)}
                  placeholder="B-"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Start #
                </label>
                <input
                  type="number"
                  min={1}
                  value={newBlockStart}
                  onChange={(e) => setNewBlockStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Seat Count
                </label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={newBlockCount}
                  onChange={(e) => setNewBlockCount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="w-36">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Seats per Row
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={newBlockPerRow}
                  onChange={(e) => setNewBlockPerRow(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddBlock(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Create Block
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
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Shifts & Default Fees
            </h2>
            <p className="text-xs text-slate-500">
              Naye student add karte waqt selected shift ki default fee prefill hoti hai
            </p>
          </div>
          {missingShifts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {missingShifts.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleRestoreShift(id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                >
                  <IconPlus className="h-3 w-3" />
                  Add {SHIFT_LABELS[id]}
                </button>
              ))}
            </div>
          )}
        </div>

        {shiftError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <div className="flex items-start gap-2 font-semibold">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{shiftError}</span>
            </div>
            {shiftAffected.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-6 text-rose-700">
                {shiftAffected.map((st) => (
                  <li key={st.id}>
                    <span className="font-semibold">{st.name}</span> (Seat #{st.seatNumber})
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
              className="grid grid-cols-2 items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12"
            >
              <div className="col-span-2 sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Shift Name
                </label>
                <input
                  type="text"
                  value={sh.name}
                  onChange={(e) => updateShiftDraft(sh.id, { name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Start
                </label>
                <input
                  type="time"
                  value={sh.startTime}
                  onChange={(e) => updateShiftDraft(sh.id, { startTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  End
                </label>
                <input
                  type="time"
                  value={sh.endTime}
                  onChange={(e) => updateShiftDraft(sh.id, { endTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Default Fee (₹)
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={sh.defaultFee}
                  onChange={(e) =>
                    updateShiftDraft(sh.id, { defaultFee: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="flex justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => handleDeleteShift(sh.id)}
                  title={`Remove ${sh.name} shift`}
                  className="rounded-lg border border-rose-200 bg-white p-2 text-rose-600 transition hover:bg-rose-50"
                >
                  <IconTrash className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {shiftsSaved ? (
                <>
                  <IconCheck className="h-4 w-4" />
                  Saved
                </>
              ) : (
                "Save Shifts"
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
