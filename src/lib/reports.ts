import { daysUntil } from "./date";
import {
  formatStudentSeatLabel,
  getEnabledSeatsCount,
  getShiftLabel,
} from "./seat-utils";
import {
  AppState,
  ExpenseCategory,
  ExpenseRecord,
  PaymentRecord,
  Shift,
  Student,
} from "./types";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "rent",
  "electricity",
  "staff_salary",
  "internet",
  "other",
];

export interface ExpenseCategoryTotal {
  category: ExpenseCategory;
  amount: number;
  count: number;
}

export interface ShiftOccupancyRow {
  shiftId: Shift;
  shiftName: string;
  studentsCount: number;
  occupiedSeats: number;
  totalEnabledSeats: number;
  occupancyPct: number;
}

export interface MonthlyReportData {
  monthPrefix: string;
  collectedAmount: number;
  collectedCount: number;
  upiAmount: number;
  cashAmount: number;
  pendingAmount: number;
  pendingCount: number;
  overdueAmount: number;
  overdueCount: number;
  newStudents: Student[];
  leftStudents: Student[];
  monthPayments: PaymentRecord[];
  shiftOccupancy: ShiftOccupancyRow[];
  monthExpenses: ExpenseRecord[];
  totalExpenses: number;
  netProfit: number;
  expenseByCategory: ExpenseCategoryTotal[];
}

export function buildMonthlyReport(
  state: AppState,
  monthPrefix: string
): MonthlyReportData {
  const { settings, students, payments } = state;
  const inactiveStudents = state.leftStudents ?? [];

  const monthPayments = payments
    .filter((p) => p.paidDate.startsWith(monthPrefix))
    .sort((a, b) => b.paidDate.localeCompare(a.paidDate));

  const collectedAmount = monthPayments.reduce((sum, p) => sum + p.amount, 0);
  const upiAmount = monthPayments
    .filter((p) => p.method === "UPI")
    .reduce((sum, p) => sum + p.amount, 0);
  const cashAmount = monthPayments
    .filter((p) => p.method === "Cash")
    .reduce((sum, p) => sum + p.amount, 0);

  // Pending = students whose due date is in the selected month OR already overdue
  const overdueStudents = students.filter((s) => daysUntil(s.feeDueDate) < 0);
  const overdueAmount = overdueStudents.reduce((sum, s) => sum + s.monthlyFee, 0);

  const pendingStudents = students.filter(
    (s) => s.feeDueDate.startsWith(monthPrefix) || daysUntil(s.feeDueDate) < 0
  );
  const pendingAmount = pendingStudents.reduce((sum, s) => sum + s.monthlyFee, 0);

  const newStudents = students
    .filter((s) => s.joinDate.startsWith(monthPrefix))
    .sort((a, b) => b.joinDate.localeCompare(a.joinDate));

  const leftStudents = inactiveStudents
    .filter((s) => (s.leftDate ?? "").startsWith(monthPrefix))
    .sort((a, b) => (b.leftDate ?? "").localeCompare(a.leftDate ?? ""));

  const totalEnabledSeats = getEnabledSeatsCount(settings);

  const shiftOccupancy: ShiftOccupancyRow[] = settings.shifts.map((shift) => {
    const shiftStudents = students.filter((s) => s.shift === shift.id);
    // Seats blocked for this shift (exact shift or full_day overlap)
    const occupiedSeatIds = new Set(
      students
        .filter((s) =>
          shift.id === "full_day"
            ? true
            : s.shift === shift.id || s.shift === "full_day"
        )
        .map((s) => s.seatId)
    );
    const occupiedSeats = occupiedSeatIds.size;
    const occupancyPct = Math.round(
      (occupiedSeats / Math.max(1, totalEnabledSeats)) * 100
    );

    return {
      shiftId: shift.id,
      shiftName: shift.name,
      studentsCount: shiftStudents.length,
      occupiedSeats,
      totalEnabledSeats,
      occupancyPct,
    };
  });

  const monthExpenses = (state.expenses ?? [])
    .filter((e) => e.expenseDate.startsWith(monthPrefix))
    .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));

  const totalExpenses = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = collectedAmount - totalExpenses;

  const expenseByCategory: ExpenseCategoryTotal[] = EXPENSE_CATEGORIES.map(
    (category) => {
      const items = monthExpenses.filter((e) => e.category === category);
      return {
        category,
        amount: items.reduce((sum, e) => sum + e.amount, 0),
        count: items.length,
      };
    }
  ).filter((row) => row.count > 0);

  return {
    monthPrefix,
    collectedAmount,
    collectedCount: monthPayments.length,
    upiAmount,
    cashAmount,
    pendingAmount,
    pendingCount: pendingStudents.length,
    overdueAmount,
    overdueCount: overdueStudents.length,
    newStudents,
    leftStudents,
    monthPayments,
    shiftOccupancy,
    monthExpenses,
    totalExpenses,
    netProfit,
    expenseByCategory,
  };
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function rowsToCsv(headers: string[], rows: (string | number | undefined)[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...bodyLines].join("\n");
}

function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportStudentsCsv(state: AppState): void {
  const { settings, students } = state;
  const inactiveStudents = state.leftStudents ?? [];
  const all = [
    ...students.map((s) => ({ ...s, status: "active" as const })),
    ...inactiveStudents.map((s) => ({ ...s, status: "left" as const })),
  ];

  const headers = [
    "Name",
    "Phone",
    "Seat",
    "Shift",
    "Monthly Fee (INR)",
    "Exam Target",
    "Join Date",
    "Due Date",
    "Left Date",
    "Status",
    "Notes",
  ];

  const rows = all.map((s) => [
    s.name,
    s.phone,
    formatStudentSeatLabel(settings, s.blockId, s.seatNumber),
    getShiftLabel(settings, s.shift),
    s.monthlyFee,
    s.examTarget,
    s.joinDate,
    s.feeDueDate,
    s.leftDate ?? "",
    s.status,
    s.notes ?? "",
  ]);

  triggerCsvDownload(
    `seatsetu-students-${new Date().toISOString().slice(0, 10)}.csv`,
    rowsToCsv(headers, rows)
  );
}

export function exportPaymentsCsv(
  state: AppState,
  monthPrefix?: string
): void {
  const { settings, payments } = state;
  const list = monthPrefix
    ? payments.filter((p) => p.paidDate.startsWith(monthPrefix))
    : payments;

  const headers = [
    "Paid Date",
    "Month",
    "Student Name",
    "Seat",
    "Shift",
    "Amount (INR)",
    "Method",
  ];

  const rows = list.map((p) => [
    p.paidDate,
    p.monthLabel,
    p.studentName,
    formatStudentSeatLabel(settings, p.blockId, p.seatNumber),
    getShiftLabel(settings, p.shift),
    p.amount,
    p.method,
  ]);

  const suffix = monthPrefix ?? new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`seatsetu-payments-${suffix}.csv`, rowsToCsv(headers, rows));
}
