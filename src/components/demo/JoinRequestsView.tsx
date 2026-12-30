"use client";

import React, { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconBan,
  IconCheck,
  IconQrCode,
  IconSparkle,
  IconTrash,
  IconWhatsApp,
} from "@/components/Icons";
import {
  SeatSuggestion,
  getBestSeatSuggestion,
  getSeatAssignmentWarnings,
  suggestSeats,
} from "@/lib/auto-assign";
import {
  buildPortalLinkWhatsAppUrl,
  generatePortalToken,
  getPortalUrl,
} from "@/lib/attendance";
import { addMonths, formatDateShort, todayISO } from "@/lib/date";
import {
  formatRelativeTimeShort,
  getJoinConfirmationWhatsAppUrl,
} from "@/lib/join-utils";
import {
  formatStudentSeatLabel,
  getFreeSeatsByBlock,
  getShiftDefaultFee,
  getShiftLabel,
  makeSeatId,
  parseSeatId,
} from "@/lib/seat-utils";
import {
  formatSuggestionReason,
  formatSuggestionWarning,
} from "@/lib/suggestion-text";
import {
  AppState,
  Gender,
  JoinRequest,
  Shift,
  Student,
} from "@/lib/types";

type RequestFilter = "pending" | "approved" | "rejected";

interface JoinRequestsViewProps {
  state: AppState;
  isDemo?: boolean;
  onApproveRequest: (
    request: JoinRequest,
    studentData: Omit<Student, "id">
  ) => void;
  onRejectRequest: (request: JoinRequest) => void;
  onBlockRequest: (request: JoinRequest) => void;
  onDeleteRequest: (request: JoinRequest) => void;
  onOpenSettings: () => void;
}

export function JoinRequestsView({
  state,
  isDemo = false,
  onApproveRequest,
  onRejectRequest,
  onBlockRequest,
  onDeleteRequest,
  onOpenSettings,
}: JoinRequestsViewProps) {
  const { t, lang } = useLanguage();
  const { settings, students } = state;
  const requests = state.joinRequests ?? [];

  const [filter, setFilter] = useState<RequestFilter>("pending");
  const [approvingReq, setApprovingReq] = useState<JoinRequest | null>(null);

  // Approve modal state
  const [selectedShift, setSelectedShift] = useState<Shift>("morning");
  const [selectedSeatId, setSelectedSeatId] = useState<string>("");
  const [monthlyFee, setMonthlyFee] = useState<string>("600");
  const [gender, setGender] = useState<Gender | "">("");
  const [joinDate, setJoinDate] = useState<string>(todayISO());
  const [approvedSummary, setApprovedSummary] = useState<{
    name: string;
    phone: string;
    seatLabel: string;
    shift: Shift;
    monthlyFee: number;
    portalToken?: string;
  } | null>(null);

  const counts = useMemo(
    () => ({
      pending: requests.filter((r) => r.status === "pending").length,
      approved: requests.filter((r) => r.status === "approved").length,
      rejected: requests.filter(
        (r) => r.status === "rejected" || r.status === "blocked"
      ).length,
    }),
    [requests]
  );

  const filteredRequests = useMemo(() => {
    if (filter === "pending") return requests.filter((r) => r.status === "pending");
    if (filter === "approved") return requests.filter((r) => r.status === "approved");
    return requests.filter(
      (r) => r.status === "rejected" || r.status === "blocked"
    );
  }, [requests, filter]);

  function openApproveModal(req: JoinRequest) {
    const validShift = settings.shifts.some((s) => s.id === req.preferredShift)
      ? req.preferredShift
      : settings.shifts[0]?.id ?? "morning";
    const best = getBestSeatSuggestion(
      {
        shift: validShift,
        gender: req.gender,
        examTarget: req.examTarget,
        notes: req.notes,
      },
      settings,
      students
    );

    setApprovingReq(req);
    setApprovedSummary(null);
    setSelectedShift(validShift);
    setGender(req.gender ?? "");
    setMonthlyFee(String(getShiftDefaultFee(settings, validShift)));
    setJoinDate(req.preferredJoinDate || todayISO());
    setSelectedSeatId(best?.seatId ?? "");
  }

  const modalSuggestions: SeatSuggestion[] = useMemo(() => {
    if (!approvingReq) return [];
    return suggestSeats(
      {
        shift: selectedShift,
        gender: gender || undefined,
        examTarget: approvingReq.examTarget,
        notes: approvingReq.notes,
      },
      settings,
      students
    );
  }, [approvingReq, selectedShift, gender, settings, students]);

  const freeByBlock = useMemo(
    () => getFreeSeatsByBlock(settings, students, selectedShift),
    [settings, students, selectedShift]
  );

  const activeSuggestion = useMemo(
    () => modalSuggestions.find((s) => s.seatId === selectedSeatId) ?? null,
    [modalSuggestions, selectedSeatId]
  );

  const manualWarnings = useMemo(() => {
    const parsed = parseSeatId(selectedSeatId);
    if (!parsed || !gender) return [];
    const block = settings.blocks.find((b) => b.id === parsed.blockId);
    if (!block) return [];
    return getSeatAssignmentWarnings(
      block,
      parsed.seatNumber,
      { gender: gender as Gender },
      students
    );
  }, [selectedSeatId, gender, settings.blocks, students]);

  function handleConfirmApprove(e: React.FormEvent) {
    e.preventDefault();
    if (!approvingReq) return;
    const parsed = parseSeatId(selectedSeatId);
    if (!parsed) return;
    const feeNum = Math.max(0, Math.round(Number(monthlyFee) || 0));
    const finalJoinDate = joinDate || todayISO();
    const rawTok = generatePortalToken();
    const portalToken = isDemo ? `demo-token-${rawTok.slice(0, 12)}` : rawTok;
    const studentData: Omit<Student, "id"> = {
      name: approvingReq.name,
      phone: approvingReq.phone,
      blockId: parsed.blockId,
      seatNumber: parsed.seatNumber,
      seatId: makeSeatId(parsed.blockId, parsed.seatNumber),
      shift: selectedShift,
      monthlyFee: feeNum,
      joinDate: finalJoinDate,
      feeDueDate: addMonths(finalJoinDate, 1),
      examTarget: approvingReq.examTarget,
      gender: gender || undefined,
      notes: approvingReq.notes,
      portalToken,
    };
    const seatLabel = formatStudentSeatLabel(
      settings,
      parsed.blockId,
      parsed.seatNumber,
      true,
      true
    );

    onApproveRequest(approvingReq, studentData);
    setApprovedSummary({
      name: approvingReq.name,
      phone: approvingReq.phone,
      seatLabel,
      shift: selectedShift,
      monthlyFee: feeNum,
      portalToken,
    });
  }

  function genderBadgeLabel(g?: Gender): string | null {
    if (g === "male") return t.gender.male;
    if (g === "female") return t.gender.female;
    if (g === "other") return t.gender.other;
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-[28px]">
            {t.joinRequests.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            {t.joinRequests.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
        >
          <IconQrCode className="h-4 w-4 text-teal-800" />
          {t.joinRequests.openQrSettings}
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["pending", t.joinRequests.filterPending, counts.pending],
            ["approved", t.joinRequests.filterApproved, counts.approved],
            ["rejected", t.joinRequests.filterRejected, counts.rejected],
          ] as [RequestFilter, string, number][]
        ).map(([id, label, count]) => {
          const active = filter === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                active
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-[#E7E2D9] bg-white text-[#44403C] hover:bg-[#FAF7F2]"
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-[1px] text-[10px] font-bold tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-[#F4EFE6] text-[#1C1917]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Requests List */}
      {filteredRequests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6CFC2] bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#1C1917]">
            {t.joinRequests.emptyTitle}
          </p>
          <p className="mt-1 text-sm text-[#57534E]">
            {t.joinRequests.emptySub}
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <IconQrCode className="h-4 w-4" />
            {t.joinRequests.openQrSettings}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRequests.map((req) => {
            const bestSeat =
              req.status === "pending"
                ? getBestSeatSuggestion(
                    {
                      shift: req.preferredShift,
                      gender: req.gender,
                      examTarget: req.examTarget,
                      notes: req.notes,
                    },
                    settings,
                    students
                  )
                : null;
            const shiftName = getShiftLabel(settings, req.preferredShift);
            const gLabel = genderBadgeLabel(req.gender);

            return (
              <div
                key={req.id}
                className="rounded-2xl border border-[#E7E2D9] bg-white p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#1C1917]">
                        {req.name}
                      </h3>
                      <span className="rounded-full border border-[#CCE3DF] bg-[#EEF6F4] px-2 py-0.5 text-[11px] font-semibold text-[#115E59]">
                        {req.examTarget}
                      </span>
                      {gLabel && (
                        <span className="rounded-full bg-[#F4EFE6] px-2 py-0.5 text-[11px] font-semibold text-[#44403C]">
                          {gLabel}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          req.status === "pending"
                            ? "bg-[#FEF6E4] text-[#92400E]"
                            : req.status === "approved"
                            ? "bg-[#EFFAF5] text-[#065F46]"
                            : "bg-[#FDF0F2] text-[#881337]"
                        }`}
                      >
                        {req.status === "pending"
                          ? t.joinRequests.pendingBadge
                          : req.status === "approved"
                          ? t.joinRequests.approvedBadge
                          : req.status === "blocked"
                          ? t.joinRequests.blockedBadge
                          : t.joinRequests.rejectedBadge}
                      </span>
                    </div>

                    <p className="text-xs text-[#57534E]">
                      +91 {req.phone} ·{" "}
                      <span className="font-semibold text-[#1C1917]">
                        {shiftName}
                      </span>{" "}
                      · {t.joinRequests.joinDateLabel}:{" "}
                      {formatDateShort(req.preferredJoinDate)} ·{" "}
                      {formatRelativeTimeShort(req.createdAt, lang)}
                    </p>

                    {req.notes && (
                      <p className="text-xs italic text-[#57534E]">
                        “{req.notes}”
                      </p>
                    )}

                    {req.status === "pending" && bestSeat && (
                      <div className="mt-1 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4]/70 px-2.5 py-1.5 text-[11px] text-[#134E4A]">
                        <IconSparkle className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                        <span className="font-semibold">
                          {t.common.seat} {bestSeat.displayLabel}
                          {bestSeat.rowName ? ` (${bestSeat.rowName})` : ""}
                        </span>
                        {bestSeat.reasons.slice(0, 2).map((r, i) => (
                          <span
                            key={i}
                            className="rounded-full bg-white px-1.5 py-[1px] text-[10px] font-medium text-teal-800"
                          >
                            {formatSuggestionReason(t, r)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {req.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => openApproveModal(req)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                        >
                          <IconCheck className="h-3.5 w-3.5" />
                          {t.joinRequests.approveBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(t.joinRequests.confirmReject(req.name))) {
                              onRejectRequest(req);
                            }
                          }}
                          className="min-h-[40px] rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
                        >
                          {t.joinRequests.rejectBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(t.joinRequests.confirmBlock(req.name))) {
                              onBlockRequest(req);
                            }
                          }}
                          title={t.joinRequests.blockBtn}
                          aria-label={t.joinRequests.blockBtn}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-[#FDF0F2]"
                        >
                          <IconBan className="h-3.5 w-3.5" />
                          {t.joinRequests.blockBtn}
                        </button>
                      </>
                    )}
                    {req.status !== "pending" && (
                      <button
                        type="button"
                        onClick={() => onDeleteRequest(req)}
                        aria-label={t.joinRequests.deleteBtn}
                        className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-[#FDF0F2]"
                      >
                        <IconTrash className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Approve Modal with Smart Auto-Suggest Seat */}
      <Modal
        open={approvingReq !== null}
        onClose={() => {
          setApprovingReq(null);
          setApprovedSummary(null);
        }}
        title={
          approvingReq
            ? approvedSummary
              ? t.joinRequests.approvedSuccessTitle
              : t.joinRequests.approveModalTitle(approvingReq.name)
            : ""
        }
        subtitle={
          approvedSummary
            ? t.joinRequests.approvedSuccessSub(approvedSummary.seatLabel)
            : t.joinRequests.approveModalSub
        }
      >
        {approvedSummary ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-[#EFFAF5] p-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white">
                <IconCheck className="h-5 w-5" />
              </div>
              <p className="mt-2 text-sm font-semibold text-[#065F46]">
                {approvedSummary.name} → {t.common.seat}{" "}
                {approvedSummary.seatLabel}
              </p>
              <p className="mt-0.5 text-xs text-[#047857]">
                {getShiftLabel(settings, approvedSummary.shift)} · ₹
                {approvedSummary.monthlyFee}
              </p>
            </div>

            <a
              href={getJoinConfirmationWhatsAppUrl({
                studentName: approvedSummary.name,
                studentPhone: approvedSummary.phone,
                seatLabel: approvedSummary.seatLabel,
                shift: approvedSummary.shift,
                monthlyFee: approvedSummary.monthlyFee,
                settings,
                lang,
                portalUrl: approvedSummary.portalToken
                  ? getPortalUrl(approvedSummary.portalToken)
                  : undefined,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <IconWhatsApp className="h-4.5 w-4.5" />
              {t.joinRequests.sendConfirmWa}
            </a>

            {approvedSummary.portalToken && (
              <a
                href={buildPortalLinkWhatsAppUrl(
                  {
                    id: "new",
                    name: approvedSummary.name,
                    phone: approvedSummary.phone,
                    blockId: "",
                    seatNumber: 0,
                    seatId: "",
                    shift: approvedSummary.shift,
                    monthlyFee: approvedSummary.monthlyFee,
                    joinDate: todayISO(),
                    feeDueDate: todayISO(),
                    examTarget: "Other",
                    portalToken: approvedSummary.portalToken,
                  },
                  getPortalUrl(approvedSummary.portalToken),
                  settings,
                  lang
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-4 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
              >
                <IconWhatsApp className="h-4 w-4" />
                {lang === "hinglish"
                  ? "Sirf Portal Link WhatsApp karein"
                  : "Send Student Portal Link"}
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                setApprovingReq(null);
                setApprovedSummary(null);
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white text-sm font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {t.joinRequests.doneBtn}
            </button>
          </div>
        ) : (
          approvingReq && (
            <form onSubmit={handleConfirmApprove} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                    {t.students.shiftLabel}
                  </label>
                  <select
                    value={selectedShift}
                    onChange={(e) => {
                      const sh = e.target.value as Shift;
                      setSelectedShift(sh);
                      setMonthlyFee(String(getShiftDefaultFee(settings, sh)));
                      const best = getBestSeatSuggestion(
                        {
                          shift: sh,
                          gender: gender || undefined,
                          examTarget: approvingReq.examTarget,
                          notes: approvingReq.notes,
                        },
                        settings,
                        students
                      );
                      setSelectedSeatId(best?.seatId ?? "");
                    }}
                    className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  >
                    {settings.shifts.map((sh) => (
                      <option key={sh.id} value={sh.id}>
                        {sh.name}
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
                    onChange={(e) => {
                      const g = e.target.value as Gender | "";
                      setGender(g);
                      const best = getBestSeatSuggestion(
                        {
                          shift: selectedShift,
                          gender: g || undefined,
                          examTarget: approvingReq.examTarget,
                          notes: approvingReq.notes,
                        },
                        settings,
                        students
                      );
                      if (best) setSelectedSeatId(best.seatId);
                    }}
                    className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  >
                    <option value="">{t.gender.unspecified}</option>
                    <option value="male">{t.gender.male}</option>
                    <option value="female">{t.gender.female}</option>
                    <option value="other">{t.gender.other}</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#44403C]">
                    {t.students.freeSeatLabel(
                      getShiftLabel(settings, selectedShift)
                    )}
                  </label>
                  {modalSuggestions[0] && (
                    <button
                      type="button"
                      onClick={() => setSelectedSeatId(modalSuggestions[0].seatId)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 hover:underline"
                    >
                      <IconSparkle className="h-3 w-3" />
                      {t.autoAssign.suggestBtn}
                    </button>
                  )}
                </div>

                <select
                  value={selectedSeatId}
                  onChange={(e) => setSelectedSeatId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                >
                  {freeByBlock.flatMap((g) => g.seats).length === 0 ? (
                    <option value="">{t.joinRequests.noSeatAvailable}</option>
                  ) : (
                    freeByBlock.map(({ block, seats }) =>
                      seats.length === 0 ? null : (
                        <optgroup key={block.id} label={block.name}>
                          {seats.map((seat) => (
                            <option key={seat.seatId} value={seat.seatId}>
                              {t.common.seat} {seat.displayLabel}
                            </option>
                          ))}
                        </optgroup>
                      )
                    )
                  )}
                </select>

                {activeSuggestion && activeSuggestion.reasons.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 py-2 text-[11px] text-[#134E4A]">
                    <IconSparkle className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                    <span className="font-semibold">
                      {t.autoAssign.suggestedBadge}:
                    </span>
                    {activeSuggestion.reasons.map((r, i) => (
                      <span
                        key={i}
                        className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-teal-800"
                      >
                        {formatSuggestionReason(t, r)}
                      </span>
                    ))}
                  </div>
                )}

                {manualWarnings.length > 0 && (
                  <div className="mt-2 space-y-1 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 py-2 text-[11px] font-medium text-[#92400E]">
                    {manualWarnings.map((w, i) => (
                      <p key={i} className="flex items-start gap-1.5">
                        <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                        <span>{formatSuggestionWarning(t, w)}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                    {t.students.monthlyFee}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                    {t.students.joinDate}
                  </label>
                  <input
                    type="date"
                    value={joinDate}
                    onChange={(e) => setJoinDate(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E7E2D9] pt-4">
                <button
                  type="button"
                  onClick={() => setApprovingReq(null)}
                  className="min-h-[42px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!selectedSeatId}
                  className="min-h-[42px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
                >
                  {t.joinRequests.confirmApproveBtn}
                </button>
              </div>
            </form>
          )
        )}
      </Modal>
    </div>
  );
}
