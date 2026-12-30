"use client";

import React, { useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import { IconEdit, IconPlus, IconTrash } from "@/components/Icons";
import { formatDateShort, formatINR, todayISO } from "@/lib/date";
import { EXPENSE_CATEGORIES, ExpenseCategoryTotal } from "@/lib/reports";
import { ExpenseCategory, ExpenseRecord } from "@/lib/types";

interface ExpensesSectionProps {
  expenses: ExpenseRecord[];
  byCategory: ExpenseCategoryTotal[];
  totalExpenses: number;
  defaultMonthPrefix: string;
  isOwner: boolean;
  onAddExpense?: (expense: Omit<ExpenseRecord, "id">) => void;
  onUpdateExpense?: (expense: ExpenseRecord) => void;
  onDeleteExpense?: (expenseId: string) => void;
}

export function ExpensesSection({
  expenses,
  byCategory,
  totalExpenses,
  defaultMonthPrefix,
  isOwner,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
}: ExpensesSectionProps) {
  const { t } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseRecord | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>("rent");
  const [amountInput, setAmountInput] = useState("");
  const [dateInput, setDateInput] = useState(todayISO());
  const [noteInput, setNoteInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const canManage = isOwner && Boolean(onAddExpense);

  function openAdd() {
    setEditing(null);
    setCategory("rent");
    setAmountInput("");
    const today = todayISO();
    setDateInput(
      today.startsWith(defaultMonthPrefix) ? today : `${defaultMonthPrefix}-01`
    );
    setNoteInput("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(item: ExpenseRecord) {
    setEditing(item);
    setCategory(item.category);
    setAmountInput(String(item.amount));
    setDateInput(item.expenseDate);
    setNoteInput(item.note ?? "");
    setFormError(null);
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const amount = Math.round(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError(t.reports.expenseInvalidAmount);
      return;
    }
    const payload = {
      category,
      amount,
      expenseDate: dateInput || todayISO(),
      note: noteInput.trim() || undefined,
    };
    if (editing && onUpdateExpense) {
      onUpdateExpense({ ...editing, ...payload });
    } else if (onAddExpense) {
      onAddExpense(payload);
    }
    setModalOpen(false);
  }

  function handleDelete(item: ExpenseRecord) {
    if (!onDeleteExpense) return;
    if (!window.confirm(t.reports.expenseDeleteConfirm)) return;
    onDeleteExpense(item.id);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E2D9] px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-base font-semibold text-[#1C1917]">
            {t.reports.expensesTitle}
          </h2>
          <p className="text-xs text-[#57534E]">
            {canManage ? t.reports.expensesSubtitle : t.reports.expenseOwnerOnly}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            <IconPlus className="h-3.5 w-3.5" />
            {t.reports.addExpenseBtn}
          </button>
        )}
      </div>

      {/* Category-wise totals */}
      {byCategory.length > 0 && (
        <div className="border-b border-[#E7E2D9] bg-[#FAF7F2]/60 px-4 py-3 sm:px-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#57534E]">
            {t.reports.categoryTotalsTitle}
          </p>
          <div className="flex flex-wrap gap-2">
            {byCategory.map((row) => {
              const pct =
                totalExpenses > 0
                  ? Math.round((row.amount / totalExpenses) * 100)
                  : 0;
              return (
                <div
                  key={row.category}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E7E2D9] bg-white px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-[#44403C]">
                    {t.reports.expenseCategories[row.category]}
                  </span>
                  <span className="font-bold text-[#1C1917] tabular-nums">
                    {formatINR(row.amount)}
                  </span>
                  <span className="text-[10px] font-medium text-[#78716C]">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expense list */}
      {expenses.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-[#57534E]">
          {t.reports.expenseEmpty}
        </div>
      ) : (
        <div className="divide-y divide-[#E7E2D9]">
          {expenses.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#F4EFE6] px-2 py-0.5 text-[11px] font-semibold text-[#44403C]">
                    {t.reports.expenseCategories[item.category]}
                  </span>
                  <span className="text-xs text-[#57534E]">
                    {formatDateShort(item.expenseDate)}
                  </span>
                </div>
                {item.note && (
                  <p className="mt-0.5 truncate text-xs text-[#44403C]">
                    {item.note}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-semibold text-rose-700 tabular-nums">
                  −{formatINR(item.amount)}
                </span>
                {canManage && onUpdateExpense && (
                  <button
                    type="button"
                    aria-label={t.common.edit}
                    onClick={() => openEdit(item)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E2D9] text-[#57534E] transition hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                  >
                    <IconEdit className="h-3.5 w-3.5" />
                  </button>
                )}
                {canManage && onDeleteExpense && (
                  <button
                    type="button"
                    aria-label={t.common.delete}
                    onClick={() => handleDelete(item)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E2D9] text-[#57534E] transition hover:border-rose-200 hover:bg-[#FDF0F2] hover:text-rose-700"
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.reports.editExpenseTitle : t.reports.addExpenseTitle}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.reports.expenseCategoryLabel}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm font-semibold text-[#1C1917] outline-none focus:border-teal-700"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t.reports.expenseCategories[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.reports.expenseAmountLabel}
              </label>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setFormError(null);
                }}
                placeholder="0"
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm font-semibold text-[#1C1917] outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.reports.expenseDateLabel}
              </label>
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-2.5 text-xs font-semibold text-[#1C1917] outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#44403C]">
              {t.reports.expenseNoteLabel}
            </label>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={t.reports.expenseNotePlaceholder}
              maxLength={140}
              className="min-h-[40px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs text-[#1C1917] outline-none focus:border-teal-700"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-700">{formError}</p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] flex-1 rounded-xl border border-[#D6CFC2] text-sm font-semibold text-[#44403C] hover:bg-[#FAF7F2]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[42px] flex-1 rounded-xl bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {t.reports.expenseSaveBtn}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
