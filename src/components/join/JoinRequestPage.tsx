"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { FeedbackFooter } from "@/components/FeedbackFooter";
import { IconCheck, IconPhone, IconWhatsApp } from "@/components/Icons";
import { formatINR, todayISO } from "@/lib/date";
import { fetchPublicLibraryByJoinCode, submitPublicJoinRequest } from "@/lib/db";
import {
  DEMO_JOIN_CODE,
  getOwnerContactWhatsAppUrl,
} from "@/lib/join-utils";
import { formatTime12h } from "@/lib/seat-utils";
import { generateId, loadState, saveState } from "@/lib/store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  EXAM_TARGETS,
  ExamTarget,
  Gender,
  JoinRequest,
  PublicLibraryInfo,
  Shift,
} from "@/lib/types";

interface JoinRequestPageProps {
  joinCode: string;
}

export function JoinRequestPage({ joinCode }: JoinRequestPageProps) {
  const { t, lang } = useLanguage();
  const normalizedCode = decodeURIComponent(joinCode || "").trim().toLowerCase();

  const [loading, setLoading] = useState(true);
  const [library, setLibrary] = useState<PublicLibraryInfo | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [shift, setShift] = useState<Shift>("morning");
  const [examTarget, setExamTarget] = useState<ExamTarget>("BPSC");
  const [gender, setGender] = useState<Gender | "">("");
  const [preferredJoinDate, setPreferredJoinDate] = useState(todayISO());
  const [notes, setNotes] = useState("");
  // Honeypot field for basic bot/spam filtering
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLibrary() {
      setLoading(true);
      setError(null);

      // Demo mode shortcut: matches default demo join code
      if (normalizedCode === DEMO_JOIN_CODE || normalizedCode === "demo") {
        const local = loadState();
        if (!active) return;
        setIsDemoMode(true);
        setLibrary({
          id: "demo",
          joinCode: local.settings.joinCode || DEMO_JOIN_CODE,
          name: local.settings.libraryName,
          area: local.settings.area,
          city: local.settings.city ?? "Patna",
          ownerPhone: local.settings.ownerPhone,
          shifts: local.settings.shifts,
        });
        setShift(local.settings.shifts[0]?.id ?? "morning");
        setLoading(false);
        return;
      }

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseClient();
        if (supabase) {
          const remote = await fetchPublicLibraryByJoinCode(
            supabase,
            normalizedCode
          );
          if (!active) return;
          if (remote) {
            setIsDemoMode(false);
            setLibrary(remote);
            setShift(remote.shifts[0]?.id ?? "morning");
            setLoading(false);
            return;
          }
        }
      }

      // Check local demo state custom joinCode fallback
      const local = loadState();
      if (
        active &&
        local.settings.joinCode?.trim().toLowerCase() === normalizedCode
      ) {
        setIsDemoMode(true);
        setLibrary({
          id: "demo",
          joinCode: local.settings.joinCode,
          name: local.settings.libraryName,
          area: local.settings.area,
          city: local.settings.city ?? "Patna",
          ownerPhone: local.settings.ownerPhone,
          shifts: local.settings.shifts,
        });
        setShift(local.settings.shifts[0]?.id ?? "morning");
        setLoading(false);
        return;
      }

      if (active) {
        setLibrary(null);
        setLoading(false);
      }
    }

    loadLibrary();
    return () => {
      active = false;
    };
  }, [normalizedCode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!library) return;
    setError(null);

    // Silent drop if honeypot is filled (bot)
    if (websiteHoneypot.trim() !== "") {
      setSubmitted(true);
      return;
    }

    const cleanName = name.trim();
    const digitsOnly = phone.replace(/\D/g, "");
    const cleanPhone =
      digitsOnly.length === 12 && digitsOnly.startsWith("91")
        ? digitsOnly.slice(2)
        : digitsOnly;

    if (cleanName.length < 2) {
      setError(t.joinRequests.errName);
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanPhone)) {
      setError(t.joinRequests.errPhone);
      return;
    }

    setSubmitting(true);
    try {
      if (isDemoMode) {
        const current = loadState();
        const requests = current.joinRequests ?? [];
        const isBlocked = requests.some(
          (r) => r.phone === cleanPhone && r.status === "blocked"
        );
        if (isBlocked) {
          setError(t.joinRequests.errBlocked);
          setSubmitting(false);
          return;
        }
        const hasPending = requests.some(
          (r) => r.phone === cleanPhone && r.status === "pending"
        );
        if (hasPending) {
          setError(t.joinRequests.errDuplicate);
          setSubmitting(false);
          return;
        }

        const newReq: JoinRequest = {
          id: generateId("jr"),
          name: cleanName,
          phone: cleanPhone,
          preferredShift: shift,
          examTarget,
          gender: gender || undefined,
          preferredJoinDate: preferredJoinDate || todayISO(),
          notes: notes.trim() || undefined,
          status: "pending",
          createdAt: new Date().toISOString(),
        };
        saveState({
          ...current,
          joinRequests: [newReq, ...requests],
        });
        setSubmitted(true);
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        setError(t.joinRequests.errGeneric);
        return;
      }

      const res = await submitPublicJoinRequest(supabase, {
        joinCode: library.joinCode,
        name: cleanName,
        phone: cleanPhone,
        shift,
        examTarget,
        gender: gender || undefined,
        preferredJoinDate: preferredJoinDate || todayISO(),
        notes: notes.trim() || undefined,
      });

      if (res.ok) {
        setSubmitted(true);
        // Fire-and-forget owner push notification (server reads name/shift from DB)
        fetch("/api/notifications/join-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            joinCode: library.joinCode,
          }),
        }).catch(() => {
          // Non-critical: request is already saved in Supabase
        });
      } else if (res.error === "duplicate_pending") {
        setError(t.joinRequests.errDuplicate);
      } else if (res.error === "blocked") {
        setError(t.joinRequests.errBlocked);
      } else if (res.error === "invalid_name") {
        setError(t.joinRequests.errName);
      } else if (res.error === "invalid_phone") {
        setError(t.joinRequests.errPhone);
      } else {
        setError(t.joinRequests.errGeneric);
      }
    } catch {
      setError(t.joinRequests.errGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 text-[#1C1917] sm:py-10">
      <div className="mx-auto max-w-md space-y-5">
        {/* Minimal top bar */}
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="shrink-0">
            <Logo compact />
          </Link>
          <LanguageToggle compact />
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-10 text-center">
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
            <p className="mt-3 text-xs font-medium text-[#57534E]">
              {t.common.loading}
            </p>
          </div>
        ) : !library ? (
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-7 text-center">
            <h1 className="font-display text-xl font-semibold text-[#1C1917]">
              {t.joinRequests.publicNotFoundTitle}
            </h1>
            <p className="mt-2 text-sm text-[#57534E]">
              {t.joinRequests.publicNotFoundDesc}
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {t.common.landingPage}
            </Link>
          </div>
        ) : submitted ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xs sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFFAF5] text-emerald-700 ring-1 ring-emerald-200">
              <IconCheck className="h-6 w-6" />
            </div>
            <h1 className="font-display mt-4 text-2xl font-semibold text-[#1C1917]">
              {t.joinRequests.publicSuccessTitle}
            </h1>
            <p className="mt-2 text-sm text-[#44403C]">
              {t.joinRequests.publicSuccessMsg}
            </p>
            <p className="mt-1 text-xs font-medium text-[#57534E]">
              {library.name} · {library.area}
              {library.city ? `, ${library.city}` : ""}
            </p>

            {library.ownerPhone && (
              <div className="mt-6 flex flex-col gap-2.5">
                <a
                  href={getOwnerContactWhatsAppUrl(
                    library.ownerPhone,
                    library.name,
                    lang
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  <IconWhatsApp className="h-4.5 w-4.5" />
                  {t.joinRequests.publicContactOwner}
                </a>
                <a
                  href={`tel:+91${library.ownerPhone.replace(/\D/g, "").slice(-10)}`}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D6CFC2] bg-white px-4 text-sm font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
                >
                  <IconPhone className="h-4 w-4" />
                  {t.joinRequests.publicCallOwner} (+91 {library.ownerPhone})
                </a>
              </div>
            )}

            {isDemoMode && (
              <p className="mt-4 rounded-xl bg-[#FEF6E4] px-3 py-2 text-[11px] font-medium text-[#92400E]">
                {t.joinRequests.publicDemoNotice}
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5 shadow-xs sm:p-6">
            <div className="border-b border-[#E7E2D9] pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
                {t.joinRequests.publicEyebrow}
              </p>
              <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight text-[#1C1917]">
                {library.name}
              </h1>
              <p className="mt-0.5 text-xs text-[#57534E]">
                {library.area}
                {library.city ? `, ${library.city}` : ""}
              </p>
              <p className="mt-2 text-xs text-[#44403C]">
                {t.joinRequests.publicSubtitle}
              </p>
              {isDemoMode && (
                <p className="mt-2 rounded-lg bg-[#FEF6E4] px-2.5 py-1.5 text-[11px] font-medium text-[#92400E]">
                  {t.joinRequests.publicDemoNotice}
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {/* Honeypot field hidden from real users */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website_url">Website</label>
                <input
                  id="website_url"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                />
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-[#FDF0F2] px-3.5 py-2.5 text-xs font-medium text-[#881337]">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.joinRequests.publicName} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.joinRequests.publicNamePlaceholder}
                  className="min-h-[46px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.joinRequests.publicPhone} *
                </label>
                <div className="flex overflow-hidden rounded-xl border border-[#D6CFC2] bg-white focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/15">
                  <span className="inline-flex items-center border-r border-[#E7E2D9] bg-[#FAF7F2] px-3 text-sm font-semibold text-[#57534E]">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder={t.joinRequests.publicPhonePlaceholder}
                    className="min-h-[46px] w-full px-3 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.joinRequests.publicShift}
                </label>
                <select
                  value={shift}
                  onChange={(e) => setShift(e.target.value as Shift)}
                  className="min-h-[46px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                >
                  {library.shifts.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {sh.name} ({formatTime12h(sh.startTime)}–
                      {formatTime12h(sh.endTime)})
                      {sh.defaultFee > 0 ? ` · ${formatINR(sh.defaultFee)}/mo` : ""}
                    </option>
                  ))}
                </select>
                {(() => {
                  const selected = library.shifts.find((sh) => sh.id === shift);
                  if (!selected || selected.defaultFee <= 0) return null;
                  return (
                    <p className="mt-1.5 text-[11px] font-medium text-[#115E59]">
                      {lang === "hinglish"
                        ? `Monthly fee: ${formatINR(selected.defaultFee)} / mahina (${selected.name})`
                        : `Monthly fee: ${formatINR(selected.defaultFee)} / month (${selected.name})`}
                    </p>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                    {t.joinRequests.publicExam}
                  </label>
                  <select
                    value={examTarget}
                    onChange={(e) => setExamTarget(e.target.value as ExamTarget)}
                    className="min-h-[46px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  >
                    {EXAM_TARGETS.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                    {t.gender.label}
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender | "")}
                    className="min-h-[46px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  >
                    <option value="">{t.gender.unspecified}</option>
                    <option value="male">{t.gender.male}</option>
                    <option value="female">{t.gender.female}</option>
                    <option value="other">{t.gender.other}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.joinRequests.publicJoinDate}
                </label>
                <input
                  type="date"
                  value={preferredJoinDate}
                  onChange={(e) => setPreferredJoinDate(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                  {t.joinRequests.publicNotes}
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.joinRequests.publicNotesPlaceholder}
                  className="min-h-[46px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm outline-none focus:border-teal-700"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
              >
                {submitting
                  ? t.joinRequests.publicSubmitting
                  : t.joinRequests.publicSubmit}
              </button>
            </form>
          </div>
        )}

        <FeedbackFooter compact subject="SeatSetu Join Page Feedback" />

        <p className="text-center text-[11px] text-[#78716C]">
          Powered by <span className="font-semibold text-[#57534E]">SeatSetu</span>
        </p>
      </div>
    </div>
  );
}
