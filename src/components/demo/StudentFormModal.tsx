"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert } from "@/components/Icons";
import {
  findDuplicateStudentByPhone,
  getBestSeatSuggestion,
  getSeatAssignmentWarnings,
  suggestSeats,
} from "@/lib/auto-assign";
import { addMonths, resolveMonthlyDueDate, todayISO } from "@/lib/date";
import {
  formatStudentSeatLabel,
  getFreeSeatsByBlock,
  getShiftDefaultFee,
  getShiftLabel,
  getShiftTimeRange,
  hasShiftConflict,
  isSeatDisabled,
  makeSeatId,
  parseSeatId,
} from "@/lib/seat-utils";
import { VisualSeatPicker } from "./VisualSeatPicker";
import {
  EXAM_TARGETS,
  ExamTarget,
  Gender,
  LibrarySettings,
  Shift,
  Student,
} from "@/lib/types";

interface StudentFormModalProps {
  open: boolean;
  onClose: () => void;
  settings: LibrarySettings;
  students: Student[];
  editingStudent?: Student | null;
  initialValues?: {
    name?: string;
    phone?: string;
    blockId?: string;
    seatNumber?: number;
    shift?: Shift;
    monthlyFee?: number;
    examTarget?: ExamTarget;
    gender?: Gender;
    notes?: string;
  } | null;
  onSave: (studentData: Omit<Student, "id">, existingId?: string) => void;
}

export function StudentFormModal({
  open,
  onClose,
  settings,
  students,
  editingStudent,
  initialValues,
  onSave,
}: StudentFormModalProps) {
  const { t, lang } = useLanguage();
  const isHi = lang === "hinglish";
  const defaultShiftId: Shift = settings.shifts[0]?.id ?? "morning";

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [shift, setShift] = useState<Shift>(defaultShiftId);
  const [selectedSeatId, setSelectedSeatId] = useState<string>("");
  const [monthlyFee, setMonthlyFee] = useState<string>("600");
  const [joinDate, setJoinDate] = useState<string>(todayISO());
  const [feeDueDate, setFeeDueDate] = useState<string>(addMonths(todayISO(), 1));
  const [examTarget, setExamTarget] = useState<ExamTarget | "">("");
  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (error && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingStudent) {
      setName(editingStudent.name);
      setPhone(editingStudent.phone);
      setShift(editingStudent.shift);
      setSelectedSeatId(editingStudent.seatId);
      setMonthlyFee(String(editingStudent.monthlyFee));
      setJoinDate(editingStudent.joinDate);
      setFeeDueDate(editingStudent.feeDueDate);
      setExamTarget(editingStudent.examTarget);
      setExamName(editingStudent.examName ?? "");
      setExamDate(editingStudent.examDate ?? "");
      setGender(editingStudent.gender ?? "");
      setNotes(editingStudent.notes ?? "");
    } else {
      const candidateShift = initialValues?.shift;
      const defShift =
        candidateShift && settings.shifts.some((s) => s.id === candidateShift)
          ? candidateShift
          : settings.shifts[0]?.id ?? "morning";

      const defGender = initialValues?.gender;
      const best = getBestSeatSuggestion(
        {
          shift: defShift,
          gender: defGender,
          examTarget: initialValues?.examTarget || undefined,
          notes: initialValues?.notes,
        },
        settings,
        students
      );
      const defSeatId =
        initialValues?.blockId && initialValues?.seatNumber !== undefined
          ? makeSeatId(initialValues.blockId, initialValues.seatNumber)
          : best?.seatId ?? "";
      const defFee =
        initialValues?.monthlyFee ?? getShiftDefaultFee(settings, defShift);
      const today = todayISO();

      setName(initialValues?.name ?? "");
      setPhone(initialValues?.phone ?? "");
      setShift(defShift);
      setSelectedSeatId(defSeatId);
      setMonthlyFee(String(defFee));
      setJoinDate(today);
      setFeeDueDate(addMonths(today, 1));
      setExamTarget(initialValues?.examTarget ?? "");
      setExamName("");
      setExamDate("");
      setGender(defGender ?? "");
      setNotes(initialValues?.notes ?? "");
    }
  }, [open, editingStudent, initialValues, students, settings]);

  const duplicateStudent = useMemo(
    () => findDuplicateStudentByPhone(students, phone, editingStudent?.id),
    [students, phone, editingStudent?.id]
  );

  const rankedSuggestions = useMemo(
    () =>
      suggestSeats(
        {
          shift,
          gender: gender || undefined,
          examTarget: examTarget || undefined,
          notes,
          excludeStudentId: editingStudent?.id,
        },
        settings,
        students
      ),
    [shift, gender, examTarget, notes, editingStudent?.id, settings, students]
  );

  const parsedSeat = parseSeatId(selectedSeatId);
  const selectedBlock = parsedSeat
    ? settings.blocks.find((b) => b.id === parsedSeat.blockId) ?? null
    : null;
  const seatIsDisabled =
    selectedBlock && parsedSeat
      ? isSeatDisabled(selectedBlock, parsedSeat.seatNumber)
      : false;
  const conflict =
    parsedSeat && !seatIsDisabled
      ? hasShiftConflict(
          students,
          parsedSeat.blockId,
          parsedSeat.seatNumber,
          shift,
          editingStudent?.id
        )
      : undefined;

  const manualWarnings = useMemo(() => {
    if (!selectedBlock || !parsedSeat || !gender || seatIsDisabled) return [];
    return getSeatAssignmentWarnings(
      selectedBlock,
      parsedSeat.seatNumber,
      { gender: gender as Gender, excludeStudentId: editingStudent?.id },
      students
    );
  }, [selectedBlock, parsedSeat, gender, seatIsDisabled, editingStudent?.id, students]);

  function handleShiftChange(newShift: Shift) {
    setShift(newShift);
    if (!editingStudent && !initialValues?.monthlyFee) {
      setMonthlyFee(String(getShiftDefaultFee(settings, newShift)));
    }
    const nextGrouped = getFreeSeatsByBlock(
      settings,
      students,
      newShift,
      editingStudent?.id
    );
    const allFreeIds = nextGrouped.flatMap((g) => g.seats.map((s) => s.seatId));
    if (!allFreeIds.includes(selectedSeatId)) {
      setSelectedSeatId(allFreeIds[0] ?? "");
    }
  }

  function handleJoinDateChange(val: string) {
    setJoinDate(val);
    if (!editingStudent && val) {
      setFeeDueDate(addMonths(val, 1));
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const cleanPhone = phone.replace(/\D/g, "");
    const fee = Number(monthlyFee);

    if (!trimmedName) {
      setError(t.students.errName);
      return;
    }
    if (cleanPhone.length < 10) {
      setError(t.students.errPhone);
      return;
    }
    if (!parsedSeat || !selectedBlock) {
      setError(t.students.errSeat);
      return;
    }
    if (seatIsDisabled) {
      setError(t.students.errSeatBlocked);
      return;
    }
    if (conflict) {
      setError(
        t.students.conflictMsg(
          conflict.name,
          getShiftLabel(settings, conflict.shift)
        )
      );
      return;
    }
    if (!Number.isFinite(fee) || fee <= 0) {
      setError(t.students.errFee);
      return;
    }

    onSave(
      {
        name: trimmedName,
        phone: cleanPhone.slice(-10),
        blockId: parsedSeat.blockId,
        seatNumber: parsedSeat.seatNumber,
        seatId: makeSeatId(parsedSeat.blockId, parsedSeat.seatNumber),
        shift,
        monthlyFee: Math.round(fee),
        joinDate,
        feeDueDate: resolveMonthlyDueDate(joinDate, feeDueDate),
        examTarget: (examTarget || "Other") as ExamTarget,
        examName: examName.trim() || undefined,
        examDate: examDate.trim() || undefined,
        dailyGoalMinutes: editingStudent?.dailyGoalMinutes,
        gender: gender || undefined,
        notes: notes.trim() || undefined,
      },
      editingStudent?.id
    );
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingStudent ? t.students.formEditTitle : t.students.formAddTitle}
      subtitle={
        editingStudent
          ? `${t.common.seat} ${formatStudentSeatLabel(settings, editingStudent.blockId, editingStudent.seatNumber)} · ${getShiftLabel(settings, editingStudent.shift)}`
          : t.students.formAddSubtitle
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            ref={errorRef}
            className="rounded-xl border border-rose-200 bg-[#FDF0F2] px-3.5 py-2.5 text-sm text-[#881337]"
          >
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.students.fullName}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.students.fullNamePlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.students.whatsappPhone}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.students.phonePlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
            {duplicateStudent && (
              <p className="mt-1 flex items-start gap-1 text-[11px] font-medium text-[#92400E]">
                <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                <span>
                  {t.autoAssign.duplicatePhoneWarn(
                    duplicateStudent.name,
                    formatStudentSeatLabel(
                      settings,
                      duplicateStudent.blockId,
                      duplicateStudent.seatNumber
                    )
                  )}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.students.shiftLabel}
            </label>
            <select
              value={shift}
              onChange={(e) => handleShiftChange(e.target.value as Shift)}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            >
              {settings.shifts.map((sh) => (
                <option key={sh.id} value={sh.id}>
                  {sh.name} ({getShiftTimeRange(settings, sh.id)})
                </option>
              ))}
              {editingStudent &&
                !settings.shifts.some((s) => s.id === editingStudent.shift) && (
                  <option value={editingStudent.shift}>
                    {getShiftLabel(settings, editingStudent.shift)}
                  </option>
                )}
            </select>
          </div>
          <div>
            <VisualSeatPicker
              settings={settings}
              students={students}
              shift={shift}
              value={selectedSeatId}
              onChange={setSelectedSeatId}
              suggestions={rankedSuggestions}
              warnings={!conflict ? manualWarnings : []}
              excludeStudentId={editingStudent?.id}
              hasConflict={Boolean(conflict || seatIsDisabled)}
              label={t.students.freeSeatLabel(getShiftLabel(settings, shift))}
            />
            {conflict && (
              <p className="mt-1.5 text-xs font-medium text-rose-700">
                {t.students.conflictMsg(
                  conflict.name,
                  getShiftLabel(settings, conflict.shift)
                )}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.students.monthlyFee}
            </label>
            <input
              type="number"
              min={100}
              step={50}
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.gender.label}
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as Gender | "")}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            >
              <option value="">{t.gender.unspecified}</option>
              <option value="male">{t.gender.male}</option>
              <option value="female">{t.gender.female}</option>
              <option value="other">{t.gender.other}</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.students.examTarget}
            </label>
            <select
              value={examTarget}
              onChange={(e) => setExamTarget(e.target.value as ExamTarget | "")}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            >
              <option value="">
                {isHi ? "Abhi chuna nahi (optional)" : "Not selected (optional)"}
              </option>
              {EXAM_TARGETS.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.students.joinDate}
            </label>
            <input
              type="date"
              value={joinDate}
              onChange={(e) => handleJoinDateChange(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.students.dueDate}
            </label>
            <input
              type="date"
              value={feeDueDate}
              onChange={(e) => setFeeDueDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {isHi ? "Exam naam (optional)" : "Exam name (optional)"}
            </label>
            <input
              type="text"
              maxLength={80}
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="e.g. BPSC 71st Prelims"
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {isHi ? "Exam date (optional)" : "Exam date (optional)"}
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#44403C]">
            {t.students.notes}
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.students.notesPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
          />
        </div>

        <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex items-center justify-end gap-2.5 border-t border-[#E7E2D9] bg-white/95 px-5 py-3.5 backdrop-blur-xs sm:-mx-6 sm:-mb-6 sm:px-6" style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" }}>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-sm font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={Boolean(conflict) || seatIsDisabled || !parsedSeat}
            className="min-h-[44px] rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {editingStudent ? t.students.saveChanges : t.students.assignAndSave}
          </button>
        </div>
      </form>
    </Modal>
  );
}
