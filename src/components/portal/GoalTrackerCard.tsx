"use client";

import React, { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { IconCheck, IconEdit, IconSparkle } from "@/components/Icons";
import { formatStudyDuration } from "@/lib/attendance";
import { formatDateShort } from "@/lib/date";
import {
  clampDailyGoalMinutes,
  getDailyGoalProgress,
  getExamCountdown,
} from "@/lib/goals";
import { ExamTarget } from "@/lib/types";

interface GoalTrackerCardProps {
  token: string;
  isDemo: boolean;
  examTarget: ExamTarget;
  examName?: string;
  examDate?: string;
  dailyGoalMinutes?: number;
  todayMinutes: number;
  onUpdated: (next: {
    examName?: string;
    examDate?: string;
    dailyGoalMinutes?: number;
  }) => void;
  onSaveDemo?: (next: {
    examName?: string;
    examDate?: string;
    dailyGoalMinutes?: number;
  }) => void;
}

const PRESET_HOURS = [3, 4, 6, 8, 10];

export function GoalTrackerCard({
  token,
  isDemo,
  examTarget,
  examName,
  examDate,
  dailyGoalMinutes,
  todayMinutes,
  onUpdated,
  onSaveDemo,
}: GoalTrackerCardProps) {
  const { lang } = useLanguage();
  const isHi = lang === "hinglish";

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(examName || "");
  const [dateInput, setDateInput] = useState(examDate || "");
  const [hoursInput, setHoursInput] = useState(
    dailyGoalMinutes ? String(Math.round((dailyGoalMinutes / 60) * 10) / 10) : "6"
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openEditor() {
    setNameInput(examName || examTarget || "");
    setDateInput(examDate || "");
    setHoursInput(
      dailyGoalMinutes
        ? String(Math.round((dailyGoalMinutes / 60) * 10) / 10)
        : "6"
    );
    setError(null);
    setEditing(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const parsedHours = Number(hoursInput);
    let nextGoalMinutes: number | null = null;
    if (hoursInput.trim() !== "") {
      if (!Number.isFinite(parsedHours) || parsedHours <= 0) {
        setError(
          isHi
            ? "Sahi daily study hours daalein (0.5 se 16 ghante)."
            : "Enter valid daily hours (0.5 to 16)."
        );
        return;
      }
      nextGoalMinutes = clampDailyGoalMinutes(parsedHours * 60);
      if (nextGoalMinutes === null) {
        setError(
          isHi
            ? "Daily goal 30 minute se 16 ghante ke beech hona chahiye."
            : "Daily goal must be between 30 min and 16 hours."
        );
        return;
      }
    }

    const payload = {
      examName: nameInput.trim() || undefined,
      examDate: dateInput.trim() || undefined,
      dailyGoalMinutes: nextGoalMinutes ?? undefined,
    };

    setSaving(true);
    setError(null);

    if (isDemo) {
      onSaveDemo?.(payload);
      onUpdated(payload);
      setSaving(false);
      setEditing(false);
      return;
    }

    try {
      const res = await fetch(
        `/api/portal/${encodeURIComponent(token)}/goal`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            examName: payload.examName ?? "",
            examDate: payload.examDate ?? "",
            dailyGoalMinutes: payload.dailyGoalMinutes ?? null,
          }),
        }
      );
      if (!res.ok) {
        setError(
          isHi
            ? "Goal save nahi ho saka. Dobara try karein."
            : "Could not save goal. Please try again."
        );
        return;
      }
      onUpdated(payload);
      setEditing(false);
    } catch {
      setError(
        isHi
          ? "Network error. Dobara try karein."
          : "Network error. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  const countdown = examDate
    ? getExamCountdown(examDate, examName || examTarget, lang)
    : null;
  const effectiveGoalMinutes = dailyGoalMinutes ?? 0;
  const progress =
    effectiveGoalMinutes > 0
      ? getDailyGoalProgress(todayMinutes, effectiveGoalMinutes)
      : null;

  return (
    <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconSparkle className="h-4.5 w-4.5 text-teal-700" />
          <h2 className="text-sm font-semibold text-[#1C1917]">
            {isHi ? "Exam & Goal Tracker" : "Goal Tracker"}
          </h2>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#D6CFC2] bg-[#FAF7F2] px-2.5 text-[11px] font-semibold text-[#44403C] transition hover:bg-[#F4EFE6]"
          >
            <IconEdit className="h-3 w-3" />
            {examDate || dailyGoalMinutes
              ? isHi
                ? "Edit"
                : "Edit"
              : isHi
              ? "Goal set karein"
              : "Set goal"}
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="mt-3 space-y-3">
          {error && (
            <p className="rounded-xl border border-rose-200 bg-[#FDF0F2] px-3 py-2 text-xs text-[#881337]">
              {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#44403C]">
                {isHi ? "Exam ka naam" : "Exam name"}
              </label>
              <input
                type="text"
                maxLength={80}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={isHi ? "e.g. BPSC 71st Prelims" : "e.g. BPSC 71st Prelims"}
                className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#44403C]">
                {isHi ? "Exam date" : "Exam date"}
              </label>
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#44403C]">
              {isHi
                ? "Roz ka study goal (ghante)"
                : "Daily study goal (hours)"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_HOURS.map((h) => {
                const active = Number(hoursInput) === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHoursInput(String(h))}
                    className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition ${
                      active
                        ? "bg-teal-700 text-white"
                        : "border border-[#D6CFC2] bg-[#FAF7F2] text-[#44403C] hover:bg-[#F4EFE6]"
                    }`}
                  >
                    {h}h
                  </button>
                );
              })}
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="16"
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
                aria-label="Custom daily hours"
                className="min-h-[34px] w-20 rounded-lg border border-[#D6CFC2] bg-white px-2.5 text-xs font-semibold outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[38px] rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#44403C]"
            >
              {isHi ? "Cancel" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <IconCheck className="h-3.5 w-3.5" />
              {saving
                ? isHi
                  ? "Saving..."
                  : "Saving..."
                : isHi
                ? "Save Goal"
                : "Save Goal"}
            </button>
          </div>
        </form>
      ) : !countdown && !progress ? (
        <div className="mt-3 rounded-xl border border-dashed border-[#D6CFC2] bg-[#FAF7F2] px-3.5 py-3 text-xs text-[#57534E]">
          <p>
            {isHi
              ? "Apni exam date aur roz ke study hours ka goal set karein — countdown aur progress bar yahan dikhenge."
              : "Set your exam date and daily study hours goal to track your countdown and daily progress here."}
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {countdown && examDate && (
            <div
              className={`rounded-xl border p-3.5 ${
                countdown.urgency === "urgent" || countdown.urgency === "today"
                  ? "border-rose-200 bg-[#FDF0F2]"
                  : countdown.urgency === "soon"
                  ? "border-[#F3DFB6] bg-[#FEF6E4]"
                  : "border-[#CCE3DF] bg-[#EEF6F4]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#1C1917]">
                    {countdown.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#44403C]">
                    {countdown.sublabel}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#44403C]">
                  {formatDateShort(examDate)}
                </span>
              </div>
            </div>
          )}

          {progress && (
            <div className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1C1917]">
                  {isHi ? "Aaj ka Study Goal" : "Today's Study Goal"}
                </span>
                <span className="font-bold tabular-nums text-teal-800">
                  {formatStudyDuration(todayMinutes)} /{" "}
                  {formatStudyDuration(effectiveGoalMinutes)}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E7E2D9]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    progress.achieved ? "bg-emerald-600" : "bg-teal-700"
                  }`}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#57534E]">
                {progress.achieved
                  ? isHi
                    ? `Shaabaash! Aaj ka ${formatStudyDuration(effectiveGoalMinutes)} goal poora ho gaya!`
                    : `Awesome! You hit your ${formatStudyDuration(effectiveGoalMinutes)} daily goal!`
                  : isHi
                  ? `${progress.percent}% poora · ${formatStudyDuration(progress.remainingMinutes)} aur baaki`
                  : `${progress.percent}% done · ${formatStudyDuration(progress.remainingMinutes)} left today`}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
