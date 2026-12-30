"use client";

import React, { useEffect, useState } from "react";
import { IconAlert, IconBan, IconCheck, IconTrash } from "@/components/Icons";
import {
  getBlockSeatNumbers,
  getSeatDisplayLabel,
  getStudentsAffectedByBlockResize,
  getStudentsInBlock,
  getStudentsOnSeat,
  isSeatDisabled,
} from "@/lib/seat-utils";
import { Block, SHIFT_LABELS, Student } from "@/lib/types";

interface BlockEditorCardProps {
  block: Block;
  students: Student[];
  canDelete: boolean;
  onSaveBlock: (updated: Block) => void;
  onDeleteBlock: (blockId: string) => void;
  onToggleSeatDisabled: (blockId: string, seatNumber: number) => void;
}

export function BlockEditorCard({
  block,
  students,
  canDelete,
  onSaveBlock,
  onDeleteBlock,
  onToggleSeatDisabled,
}: BlockEditorCardProps) {
  const [name, setName] = useState(block.name);
  const [seatPrefix, setSeatPrefix] = useState(block.seatPrefix);
  const [seatStart, setSeatStart] = useState(String(block.seatStart));
  const [seatCount, setSeatCount] = useState(String(block.seatCount));
  const [seatsPerRow, setSeatsPerRow] = useState(String(block.seatsPerRow));
  const [showSeatToggles, setShowSeatToggles] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [affectedStudents, setAffectedStudents] = useState<Student[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(block.name);
    setSeatPrefix(block.seatPrefix);
    setSeatStart(String(block.seatStart));
    setSeatCount(String(block.seatCount));
    setSeatsPerRow(String(block.seatsPerRow));
  }, [block]);

  const studentsInBlock = getStudentsInBlock(students, block.id);
  const seatNumbers = getBlockSeatNumbers(block);
  const validDisabledCount = block.disabledSeats.filter((n) =>
    seatNumbers.includes(n)
  ).length;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAffectedStudents([]);

    const trimmedName = name.trim();
    const startNum = Math.floor(Number(seatStart));
    const countNum = Math.floor(Number(seatCount));
    const perRowNum = Math.floor(Number(seatsPerRow));

    if (!trimmedName) {
      setError("Block ka naam zaroori hai.");
      return;
    }
    if (!Number.isFinite(startNum) || startNum < 1) {
      setError("Start seat number 1 ya usse bada hona chahiye.");
      return;
    }
    if (!Number.isFinite(countNum) || countNum < 1 || countNum > 300) {
      setError("Total seats 1 se 300 ke beech honi chahiye.");
      return;
    }
    if (!Number.isFinite(perRowNum) || perRowNum < 1 || perRowNum > 20) {
      setError("Seats per row 1 se 20 ke beech hona chahiye.");
      return;
    }

    const affected = getStudentsAffectedByBlockResize(
      students,
      block.id,
      startNum,
      countNum
    );
    if (affected.length > 0) {
      setAffectedStudents(affected);
      setError(
        `${affected.length} student is range ke bahar ho jayenge. Pehle unhe doosri seat pe move karein:`
      );
      return;
    }

    const validNums = new Set(
      Array.from({ length: countNum }, (_, i) => startNum + i)
    );
    const cleanedDisabled = block.disabledSeats.filter((n) => validNums.has(n));

    onSaveBlock({
      ...block,
      name: trimmedName,
      seatPrefix: seatPrefix.trim(),
      seatStart: startNum,
      seatCount: countNum,
      seatsPerRow: perRowNum,
      disabledSeats: cleanedDisabled,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  }

  function handleDelete() {
    setError(null);
    setAffectedStudents([]);
    if (!canDelete) {
      setError("Kam se kam 1 block hona zaroori hai.");
      return;
    }
    if (studentsInBlock.length > 0) {
      setAffectedStudents(studentsInBlock);
      setError(
        `Is block me ${studentsInBlock.length} active students hain. Delete karne se pehle unhe doosre block me move karein:`
      );
      return;
    }
    const ok = window.confirm(
      `Block "${block.name}" (${block.seatCount} seats) ko delete karna hai?`
    );
    if (ok) onDeleteBlock(block.id);
  }

  function handleSeatToggle(num: number) {
    setError(null);
    setAffectedStudents([]);
    const currentlyDisabled = isSeatDisabled(block, num);
    if (!currentlyDisabled) {
      const occupants = getStudentsOnSeat(students, block.id, num);
      if (occupants.length > 0) {
        setAffectedStudents(occupants);
        setError(
          `Seat ${getSeatDisplayLabel(block, num)} par student assigned hai. Disable karne se pehle move/vacate karein:`
        );
        return;
      }
    }
    onToggleSeatDisabled(block.id, num);
  }

  const endNum = block.seatStart + block.seatCount - 1;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">{block.name}</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {getSeatDisplayLabel(block, block.seatStart)} –{" "}
            {getSeatDisplayLabel(block, endNum)} • {block.seatCount} seats •{" "}
            {block.seatsPerRow}/row • {studentsInBlock.length} students
            {validDisabledCount > 0 ? ` • ${validDisabledCount} blocked` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDelete}
          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
        >
          <IconTrash className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <div className="flex items-start gap-2 font-semibold">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          {affectedStudents.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-6 text-rose-700">
              {affectedStudents.map((st) => (
                <li key={st.id}>
                  <span className="font-semibold">{st.name}</span> — Seat{" "}
                  {getSeatDisplayLabel(block, st.seatNumber)} (
                  {SHIFT_LABELS[st.shift]})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-4 space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="col-span-2 sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Block Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hall A / AC Hall"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Prefix
            </label>
            <input
              type="text"
              value={seatPrefix}
              onChange={(e) => setSeatPrefix(e.target.value)}
              placeholder="A-"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Start #
            </label>
            <input
              type="number"
              min={1}
              value={seatStart}
              onChange={(e) => setSeatStart(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Seats
            </label>
            <input
              type="number"
              min={1}
              max={300}
              value={seatCount}
              onChange={(e) => setSeatCount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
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
              value={seatsPerRow}
              onChange={(e) => setSeatsPerRow(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSeatToggles((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <IconBan className="h-3.5 w-3.5" />
              {showSeatToggles
                ? "Hide Blocked Seats"
                : `Disable / Enable Seats (${validDisabledCount})`}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {savedNotice ? (
                <>
                  <IconCheck className="h-3.5 w-3.5" />
                  Saved
                </>
              ) : (
                "Save Block"
              )}
            </button>
          </div>
        </div>
      </form>

      {showSeatToggles && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-xs text-slate-600">
            Seat pe tap karke disable/block (tooti ya staff seat) ya re-enable karein.
            Occupied seat block nahi hogi.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {seatNumbers.map((num) => {
              const disabled = isSeatDisabled(block, num);
              const occupied = getStudentsOnSeat(students, block.id, num).length > 0;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleSeatToggle(num)}
                  title={
                    disabled
                      ? "Blocked — click to enable"
                      : occupied
                      ? "Occupied — move student first"
                      : "Click to block seat"
                  }
                  className={`min-w-[44px] rounded-lg border px-2 py-1.5 text-xs font-bold transition ${
                    disabled
                      ? "border-slate-400 bg-slate-300 text-slate-600 line-through"
                      : occupied
                      ? "border-teal-200 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-800 hover:border-rose-300 hover:bg-rose-50"
                  }`}
                >
                  {getSeatDisplayLabel(block, num)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
