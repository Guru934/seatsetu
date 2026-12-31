export type Language = "en" | "hinglish";

export type CoreShift = "morning" | "evening" | "full_day";

export type Shift = CoreShift | (string & {});

export type ExamTarget =
  | "BPSC"
  | "UPSC"
  | "SSC"
  | "Banking"
  | "NEET"
  | "JEE"
  | "Other";

export type SeatStatus = "free" | "occupied" | "expiring" | "expired" | "disabled";

export type SeatOccupancyState = "free" | "half" | "full" | "disabled";

export type ShiftViewMode = "all" | Shift;

export type SeatMapDensity = "comfortable" | "compact";

export type SeatFilter =
  | "all"
  | "free"
  | "any_free"
  | "half"
  | "full"
  | "due"
  | `free_shift:${Shift}`;

export type PaymentMethod = "UPI" | "Cash";

export type ExpenseCategory =
  | "rent"
  | "electricity"
  | "staff_salary"
  | "internet"
  | "other";

export interface ExpenseRecord {
  id: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string; // YYYY-MM-DD
  note?: string;
  createdById?: string;
  createdByName?: string;
  createdAt?: string; // ISO timestamp
}

export type PaymentClaimStatus = "pending" | "approved" | "rejected" | "expired";

export type Gender = "male" | "female" | "other";

export type JoinRequestStatus = "pending" | "approved" | "rejected" | "blocked";

export type RowLayoutType = "double" | "single" | "cabin";

export interface ExtraSeat {
  seatNumber: number;
  label?: string; // e.g. "Corner", "Wall", "Window"
  sectionLabel?: string; // optional section label e.g. "Girls", "AC", "Quiet"
}

export interface SeatRow {
  id: string;
  name: string; // e.g. "Table 1", "Row A", "Cabin 1"
  layoutType: RowLayoutType;
  seatsPerSide: number; // double => 2 * seatsPerSide seats; single/cabin => seatsPerSide seats
  seatStart: number; // starting seat number in this row
  sectionLabel?: string; // optional row-level label e.g. "AC", "Girls"
}

export interface LayoutTemplate {
  id: string;
  nameKey: "patna100" | "cabin48" | "small32" | "wall30";
  rowCount: number;
  seatsPerSide: number;
  layoutType: RowLayoutType;
  seatStart: number;
  rowNamePrefix: string;
  seatPrefix: string;
}

export interface Block {
  id: string;
  name: string;
  seatPrefix: string;
  seatStart: number;
  seatCount: number;
  seatsPerRow: number;
  disabledSeats: number[];
  layout?: SeatRow[]; // optional; absent/empty falls back to flat grid
  extraSeats?: ExtraSeat[]; // optional one-sided corner/wall/window seats outside rows
  seatSections?: Record<string, string>; // optional seatNumber -> section label (e.g. "14": "Girls")
}

export interface ShiftConfig {
  id: Shift;
  name: string;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  defaultFee: number;
}

export interface LibrarySettings {
  libraryName: string;
  area: string;
  city?: string;
  ownerName?: string;
  ownerPhone: string;
  upiId: string;
  whatsappTemplate?: string;
  joinCode?: string; // unique public code for QR student self-registration
  reportDay?: number; // 0 = Sunday .. 6 = Saturday (weekly report reminder day)
  kioskPin?: string; // optional 4-6 digit PIN for staff/kiosk attendance mode
  attendanceCode?: string; // static entrance QR code (demo mode; live mode uses server API)
  googleReviewUrl?: string; // optional Google review link shown on portal & receipts
  noticeText?: string; // optional single active owner notice for student portal
  noticeUpdatedAt?: string; // ISO timestamp when notice was posted/updated
  blocks: Block[];
  shifts: ShiftConfig[];
}

export interface SeatRef {
  blockId: string;
  seatNumber: number;
  seatId: string; // composite identity: `${blockId}:${seatNumber}`
}

export interface Student {
  id: string;
  name: string;
  phone: string;
  blockId: string;
  seatNumber: number;
  seatId: string;
  shift: Shift;
  monthlyFee: number;
  joinDate: string; // YYYY-MM-DD
  feeDueDate: string; // YYYY-MM-DD
  leftDate?: string; // YYYY-MM-DD (set when student leaves / becomes inactive)
  examTarget: ExamTarget;
  examName?: string; // optional custom exam name (e.g. "BPSC 71st Prelims")
  examDate?: string; // optional YYYY-MM-DD target exam date
  dailyGoalMinutes?: number; // optional daily study goal in minutes (e.g. 360 = 6h)
  gender?: Gender; // optional
  notes?: string;
  portalToken?: string; // unique random token for /me/[token] student portal
  paidTowardsDue?: number; // partial amount paid towards current cycle due
  discountAmount?: number; // discount/waiver applied to current cycle due
  discountReason?: string; // optional reason for discount/waiver
  claimsDisabled?: boolean; // owner disabled "I have paid" claims for this student
  reviewDoneAt?: string; // ISO timestamp when student clicked/confirmed Google review
}

export interface PaymentRecord {
  id: string;
  studentId: string;
  studentName: string;
  blockId: string;
  seatNumber: number;
  seatId: string;
  shift: Shift;
  amount: number;
  paidDate: string; // YYYY-MM-DD
  monthLabel: string; // e.g. "Dec 2026"
  method: PaymentMethod;
  receiptNo?: string; // sequential per library, e.g. "SS-2026-001"
  note?: string;
  dueDateSnapshot?: string; // YYYY-MM-DD period/due date covered
  discountAmount?: number;
  isPartial?: boolean;
  utrRef?: string;
  collectedByName?: string; // owner or staff name who recorded the payment
  collectedById?: string; // auth.uid of collector (live mode)
}

export type StaffPermissionKey =
  | "admission"
  | "fees"
  | "attendance"
  | "reports";

export interface StaffPermissions {
  admission: boolean;
  fees: boolean;
  attendance: boolean;
  reports: boolean;
}

export type StaffStatus = "invited" | "active" | "disabled";

export type LibraryAccessRole = "owner" | "staff";

export interface StaffMember {
  id: string;
  libraryId?: string;
  userId?: string;
  email: string;
  name: string;
  permissions: StaffPermissions;
  status: StaffStatus;
  createdAt: string; // ISO timestamp
  acceptedAt?: string;
}

export interface CurrentActor {
  role: LibraryAccessRole;
  userId?: string;
  staffId?: string;
  name: string;
  email?: string;
  permissions: StaffPermissions;
}

export interface AccessibleLibrarySummary {
  id: string;
  name: string;
  area: string;
  city: string;
  role: LibraryAccessRole;
  staffRecord?: StaffMember;
}

export interface PaymentClaim {
  id: string;
  studentId: string;
  studentName: string;
  seatLabel?: string;
  shift?: Shift;
  amount: number;
  utrRef?: string;
  note?: string;
  status: PaymentClaimStatus;
  rejectReason?: string;
  paymentId?: string;
  createdAt: string; // ISO timestamp
  decidedAt?: string;
  expiresAt?: string; // ISO timestamp (7 days from submission)
}

export interface WaitingEntry {
  id: string;
  name: string;
  phone: string;
  preferredShift: Shift;
  examTarget: ExamTarget;
  requestedDate: string; // YYYY-MM-DD
  budgetFee: number;
  gender?: Gender; // optional
  notes?: string;
}

export interface JoinRequest {
  id: string;
  name: string;
  phone: string;
  preferredShift: Shift;
  examTarget: ExamTarget;
  gender?: Gender;
  preferredJoinDate: string; // YYYY-MM-DD
  notes?: string;
  status: JoinRequestStatus;
  createdAt: string; // ISO timestamp
  decidedAt?: string;
  decidedStudentId?: string;
}

export interface PublicLibraryInfo {
  id: string;
  joinCode: string;
  name: string;
  area: string;
  city: string;
  ownerPhone: string;
  shifts: ShiftConfig[];
}

export type AttendanceSource = "qr" | "manual" | "kiosk";

export interface AttendanceRecord {
  id: string;
  studentId: string;
  attendanceDate: string; // YYYY-MM-DD (IST)
  checkIn: string; // ISO timestamptz
  checkOut: string | null; // ISO timestamptz | null when currently inside
  source: AttendanceSource;
  flagged?: boolean; // true if scan happened far outside student's shift timing
  flagReason?: string | null; // e.g. "outside_shift"
}

export interface StudentPortalData {
  libraryName: string;
  joinCode?: string;
  area: string;
  city: string;
  ownerPhone: string;
  upiId: string;
  googleReviewUrl?: string;
  noticeText?: string;
  noticeUpdatedAt?: string;
  student: {
    name: string;
    seatLabel: string;
    shiftName: string;
    shiftTiming: string;
    examTarget: ExamTarget;
    examName?: string;
    examDate?: string;
    dailyGoalMinutes?: number;
    monthlyFee: number;
    feeDueDate: string;
    joinDate: string;
    paidTowardsDue: number;
    discountAmount: number;
    discountReason?: string;
    balanceDue: number;
    claimsDisabled?: boolean;
    reviewDoneAt?: string;
  };
  payments: {
    id: string;
    receiptNo?: string;
    amount: number;
    paidDate: string;
    monthLabel: string;
    method: PaymentMethod;
    note?: string;
    dueDateSnapshot?: string;
    discountAmount?: number;
    isPartial?: boolean;
    utrRef?: string;
    collectedByName?: string;
  }[];
  claims: {
    id: string;
    amount: number;
    utrRef?: string;
    note?: string;
    status: PaymentClaimStatus;
    rejectReason?: string;
    paymentId?: string;
    createdAt: string;
    decidedAt?: string;
    expiresAt?: string;
  }[];
  studyStats: {
    todayMinutes: number;
    weekMinutes: number;
    monthMinutes: number;
    streakDays: number;
    attendedToday?: boolean;
    isInsideNow: boolean;
    activeCheckIn: string | null;
  };
  recentAttendance: {
    id: string;
    date: string;
    checkIn: string;
    checkOut: string | null;
    durationMinutes: number;
    source: AttendanceSource;
  }[];
}

export interface AppState {
  settings: LibrarySettings;
  students: Student[];
  leftStudents?: Student[];
  payments: PaymentRecord[];
  paymentClaims?: PaymentClaim[];
  waitingList: WaitingEntry[];
  joinRequests?: JoinRequest[];
  attendance?: AttendanceRecord[];
  staff?: StaffMember[];
  expenses?: ExpenseRecord[];
}

export type BillingCycle = "monthly" | "yearly";

export type SubscriptionPlan = "trial" | "standard" | "basic" | "pro";

export type SubscriptionStatus = "trial" | "active" | "expired";

export interface SubscriptionInfo {
  libraryId: string;
  plan: SubscriptionPlan;
  trialEndsAt: string; // ISO timestamptz
  currentPeriodEnd: string | null; // ISO timestamptz | null
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminLibraryRow {
  id: string;
  name: string;
  area: string;
  city: string;
  ownerName: string;
  ownerPhone: string;
  createdAt: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  daysRemaining: number;
  formattedExpiry: string | null;
  activeStudentsCount: number;
  totalSeats: number;
  collectedThisMonth: number;
  collectedTotal: number;
}

export interface AdminDashboardSummary {
  totalLibraries: number;
  trialCount: number;
  activeCount: number;
  expiredCount: number;
  collectedThisMonth: number;
  totalActiveStudents: number;
}

export interface AdminDashboardData {
  summary: AdminDashboardSummary;
  libraries: AdminLibraryRow[];
}

export const SHIFT_LABELS: Record<string, string> = {
  morning: "Morning",
  evening: "Evening",
  full_day: "Full Day",
};

export const ALL_SHIFT_IDS: CoreShift[] = ["morning", "evening", "full_day"];

export const EXAM_TARGETS: ExamTarget[] = [
  "BPSC",
  "UPSC",
  "SSC",
  "Banking",
  "NEET",
  "JEE",
  "Other",
];

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}
