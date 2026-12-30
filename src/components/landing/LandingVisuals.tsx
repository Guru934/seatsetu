"use client";

import React from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconCheck,
  IconClock,
  IconQrCode,
  IconRupee,
  IconUsers,
} from "@/components/Icons";
import { Language } from "@/lib/types";

type MockSeatState =
  | "free"
  | "half_m"
  | "half_e"
  | "full"
  | "expiring"
  | "expired";

interface MockSeat {
  num: number;
  state: MockSeatState;
}

// Opposite-facing table layout (1–6 top, 12–7 bottom)
const TOP_ROW: MockSeat[] = [
  { num: 1, state: "full" },
  { num: 2, state: "expired" },
  { num: 3, state: "half_m" },
  { num: 4, state: "half_e" },
  { num: 5, state: "free" },
  { num: 6, state: "full" },
];

const BOTTOM_ROW: MockSeat[] = [
  { num: 12, state: "free" },
  { num: 11, state: "half_m" },
  { num: 10, state: "expiring" },
  { num: 9, state: "full" },
  { num: 8, state: "half_e" },
  { num: 7, state: "full" },
];

function MiniSeatCell({ seat }: { seat: MockSeat }) {
  let cls =
    "relative flex h-[44px] flex-col items-center justify-between rounded-lg border px-1 py-1.5 text-[11px] font-bold leading-none transition";
  let style: React.CSSProperties | undefined;

  if (seat.state === "free") {
    cls += " border-dashed border-emerald-500 bg-[#EFFAF5] text-[#065F46]";
  } else if (seat.state === "half_m" || seat.state === "half_e") {
    cls += " border-teal-600/80 text-[#134E4A]";
    style = {
      background:
        seat.state === "half_m"
          ? "linear-gradient(100deg, #CCFBF1 50%, #F7FDFB 50%)"
          : "linear-gradient(100deg, #F7FDFB 50%, #CCFBF1 50%)",
    };
  } else if (seat.state === "full") {
    cls += " border-teal-800 bg-teal-700 text-white";
  } else if (seat.state === "expiring") {
    cls += " border-2 border-amber-500 bg-[#FEF6E4] text-[#92400E]";
  } else {
    cls += " border-2 border-rose-600 bg-[#FDF0F2] text-[#881337]";
  }

  const leftFilled =
    seat.state === "full" ||
    seat.state === "half_m" ||
    seat.state === "expiring" ||
    seat.state === "expired";
  const rightFilled = seat.state === "full" || seat.state === "half_e";

  const filledSeg =
    seat.state === "full"
      ? "bg-white/90"
      : seat.state === "expiring"
      ? "bg-amber-600"
      : seat.state === "expired"
      ? "bg-rose-600"
      : "bg-teal-700";

  const emptySeg =
    seat.state === "full"
      ? "bg-white/30"
      : "border border-dashed border-emerald-600/50 bg-transparent";

  return (
    <div className={cls} style={style}>
      <span>{seat.num}</span>
      <div className="flex w-full gap-0.5 px-0.5">
        <span
          className={`h-1.5 flex-1 rounded-[2px] ${
            leftFilled ? filledSeg : emptySeg
          }`}
        />
        <span
          className={`h-1.5 flex-1 rounded-[2px] ${
            rightFilled ? filledSeg : emptySeg
          }`}
        />
      </div>
    </div>
  );
}

export function HeroPhoneSeatMapPreview({ lang }: { lang: Language }) {
  const isHi = lang === "hinglish";

  return (
    <div className="mx-auto w-full max-w-[360px]">
      {/* Subtle phone frame */}
      <div className="rounded-[2rem] border-[6px] border-[#1C1917] bg-[#FAF7F2] p-2.5 shadow-[0_20px_50px_rgba(28,25,23,0.16)]">
        {/* Top notch pill */}
        <div className="mx-auto mb-2.5 h-1.5 w-16 rounded-full bg-[#D6CFC2]" />

        {/* App screen */}
        <div className="rounded-[1.35rem] border border-[#E7E2D9] bg-white p-3.5">
          {/* App header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#E7E2D9] pb-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#1C1917]">
                Nalanda Library
              </p>
              <p className="text-[10px] font-medium text-[#57534E]">
                Hall A · {isHi ? "Sab shifts" : "All shifts"}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#EFFAF5] px-2 py-0.5 text-[10px] font-semibold text-[#065F46] ring-1 ring-emerald-200">
              {isHi ? "5 open" : "5 open"}
            </span>
          </div>

          {/* Double opposite-facing table */}
          <div className="mt-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-2.5">
            <div className="mb-2 flex items-center justify-between text-[10px] font-semibold text-[#44403C]">
              <span>Table 1</span>
              <span className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-bold text-teal-800 ring-1 ring-[#CCE3DF]">
                AC
              </span>
            </div>

            {/* Side A */}
            <div className="grid grid-cols-6 gap-1">
              {TOP_ROW.map((s) => (
                <MiniSeatCell key={s.num} seat={s} />
              ))}
            </div>

            {/* Physical desk strip */}
            <div className="my-1.5 flex h-4 items-center justify-center rounded bg-[#E7E2D9] text-[8px] font-bold uppercase tracking-[0.18em] text-[#57534E]">
              {isHi ? "Desk" : "Table"}
            </div>

            {/* Side B (opposite-facing reversed) */}
            <div className="grid grid-cols-6 gap-1">
              {BOTTOM_ROW.map((s) => (
                <MiniSeatCell key={s.num} seat={s} />
              ))}
            </div>
          </div>

          {/* Legend chips */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[9px] font-semibold text-[#57534E]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] border border-dashed border-emerald-500 bg-[#EFFAF5]" />
              Free
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-[2px] border border-teal-600/80"
                style={{
                  background: "linear-gradient(100deg, #CCFBF1 50%, #F7FDFB 50%)",
                }}
              />
              {isHi ? "Half" : "Half"}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] bg-teal-700" />
              Full
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] border border-amber-500 bg-[#FEF6E4]" />
              ≤3d
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-[2px] border border-rose-600 bg-[#FDF0F2]" />
              Due
            </span>
          </div>

          {/* Compact overdue reminder card */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-2.5 py-2">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-[#78350F]">
                Priya Kumari · #2
              </p>
              <p className="text-[10px] text-[#92400E]">
                ₹600 · {isHi ? "3 din due" : "3d overdue"}
              </p>
            </div>
            <Link
              href="/demo?tab=fees"
              className="shrink-0 rounded-lg bg-teal-700 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-teal-800"
            >
              {isHi ? "Remind" : "Remind"}
            </Link>
          </div>

          {/* Quick CTA */}
          <Link
            href="/demo"
            className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1C1917] px-3 text-xs font-semibold text-white transition hover:bg-[#292524]"
          >
            {isHi ? "Poora demo kholein" : "Open interactive demo"}
            <IconArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function MiniQrSvg() {
  // Clean geometric static QR-style SVG mark (decorative visual preview)
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-14 w-14 shrink-0 rounded-lg border border-[#E7E2D9] bg-white p-1"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="18" height="18" rx="2" fill="none" stroke="#1C1917" strokeWidth="3.5" />
      <rect x="9.5" y="9.5" width="7" height="7" rx="1" fill="#0F766E" />
      <rect x="42" y="4" width="18" height="18" rx="2" fill="none" stroke="#1C1917" strokeWidth="3.5" />
      <rect x="47.5" y="9.5" width="7" height="7" rx="1" fill="#1C1917" />
      <rect x="4" y="42" width="18" height="18" rx="2" fill="none" stroke="#1C1917" strokeWidth="3.5" />
      <rect x="9.5" y="47.5" width="7" height="7" rx="1" fill="#1C1917" />
      <rect x="28" y="6" width="5" height="5" fill="#1C1917" />
      <rect x="28" y="16" width="5" height="5" fill="#0F766E" />
      <rect x="28" y="28" width="8" height="8" rx="1" fill="#1C1917" />
      <rect x="6" y="28" width="5" height="5" fill="#1C1917" />
      <rect x="16" y="28" width="5" height="5" fill="#0F766E" />
      <rect x="42" y="28" width="5" height="5" fill="#1C1917" />
      <rect x="52" y="28" width="6" height="6" fill="#0F766E" />
      <rect x="28" y="42" width="6" height="6" fill="#1C1917" />
      <rect x="40" y="42" width="7" height="7" fill="#0F766E" />
      <rect x="52" y="42" width="6" height="12" fill="#1C1917" />
      <rect x="28" y="53" width="10" height="5" fill="#1C1917" />
      <rect x="42" y="53" width="6" height="5" fill="#1C1917" />
    </svg>
  );
}

export function NewFeaturesVisualGrid({ lang }: { lang: Language }) {
  const isHi = lang === "hinglish";

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
            {isHi ? "Dekh kar samjhein" : "See it in action"}
          </p>
          <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
            {isHi ? "Naye features, ek nazar me" : "Built for modern libraries"}
          </h2>
        </div>
        <Link
          href="/demo"
          className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-teal-800 hover:underline"
        >
          {isHi ? "Sab demo me dekhein" : "Try all in live demo"}
          <IconArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Attendance QR */}
        <div className="flex flex-col rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
              <IconQrCode className="h-4 w-4 text-teal-700" />
              {isHi ? "Attendance QR" : "Attendance QR"}
            </span>
            <span className="rounded-full bg-[#EFFAF5] px-2 py-0.5 text-[10px] font-semibold text-[#065F46]">
              Static
            </span>
          </div>
          <div className="mt-3 flex flex-1 items-center gap-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
            <MiniQrSvg />
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-bold text-[#1C1917]">
                {isHi ? "12 andar abhi" : "12 inside now"}
              </p>
              <p className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#92400E] ring-1 ring-[#F3DFB6]">
                <IconClock className="h-3 w-3" />
                {isHi ? "7 din streak" : "7-day streak"}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-[#57534E]">
            {isHi ? "Ek baar print, scan se check-in." : "Print once. Scan to check in."}
          </p>
        </div>

        {/* 2. Student Portal */}
        <div className="flex flex-col rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
              <IconRupee className="h-4 w-4 text-teal-700" />
              {isHi ? "Student Portal" : "Student Portal"}
            </span>
            <span className="rounded-full bg-[#EEF6F4] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#115E59]">
              /me
            </span>
          </div>
          <div className="mt-3 flex-1 space-y-2 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#1C1917]">Seat 14 · AC</span>
              <span className="font-bold text-[#B45309]">₹600 due</span>
            </div>
            <div className="flex h-7 items-center justify-center rounded-lg bg-teal-700 text-[10px] font-semibold text-white">
              {isHi ? "UPI se Pay karein" : "Pay via UPI"}
            </div>
            <p className="text-center text-[9px] font-medium text-[#57534E]">
              {isHi ? "Hours • Receipts • Fee status" : "Hours • Receipts • Fee status"}
            </p>
          </div>
          <p className="mt-2.5 text-xs text-[#57534E]">
            {isHi ? "Student apni fee aur UPI khud dekhe." : "Students view dues & pay by UPI."}
          </p>
        </div>

        {/* 3. Numbered Receipts */}
        <div className="flex flex-col rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
              <IconCheck className="h-4 w-4 text-teal-700" />
              {isHi ? "Auto Receipts" : "Receipts"}
            </span>
            <span className="rounded bg-[#EEF6F4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#115E59]">
              SS-2026-042
            </span>
          </div>
          <div className="mt-3 flex-1 space-y-1.5 rounded-xl border border-dashed border-[#D6CFC2] bg-[#FAF7F2] p-3 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#57534E]">Aman Kumar</span>
              <span className="font-bold text-[#065F46]">₹600</span>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-[#57534E]">Cash / UPI</span>
              <span className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#1C1917] ring-1 ring-[#E7E2D9]">
                Paid
              </span>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-[#57534E]">
            {isHi ? "Print ya seedhe WhatsApp share." : "Printable & WhatsApp shareable."}
          </p>
        </div>

        {/* 4. Staff Login */}
        <div className="flex flex-col rounded-2xl border border-[#E7E2D9] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
              <IconUsers className="h-4 w-4 text-teal-700" />
              {isHi ? "Staff Login" : "Staff Login"}
            </span>
            <span className="rounded-full bg-[#FEF6E4] px-2 py-0.5 text-[10px] font-semibold text-[#92400E]">
              Safe
            </span>
          </div>
          <div className="mt-3 flex-1 space-y-1.5 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3">
            <p className="text-[11px] font-semibold text-[#1C1917]">Anjali Verma</p>
            <div className="flex flex-wrap gap-1 text-[9px] font-semibold">
              <span className="rounded-full bg-[#EFFAF5] px-2 py-0.5 text-[#065F46]">
                ✓ Admission
              </span>
              <span className="rounded-full bg-[#EFFAF5] px-2 py-0.5 text-[#065F46]">
                ✓ Fees
              </span>
              <span className="rounded-full bg-[#E7E2D9] px-2 py-0.5 text-[#57534E]">
                🔒 Reports
              </span>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-[#57534E]">
            {isHi ? "Permission control owner ke haath." : "Owner controls exact access."}
          </p>
        </div>
      </div>
    </section>
  );
}
