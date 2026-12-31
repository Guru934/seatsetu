import { SupabaseClient } from "@supabase/supabase-js";
import { generatePortalToken } from "./attendance";
import { resolveMonthlyDueDate, todayISO } from "./date";
import { generateJoinCode } from "./join-utils";
import { normalizePermissions } from "./permissions";
import { makeSeatId } from "./seat-utils";
import {
  AccessibleLibrarySummary,
  AppState,
  AttendanceRecord,
  AttendanceSource,
  Block,
  ExamTarget,
  ExpenseCategory,
  ExpenseRecord,
  ExtraSeat,
  Gender,
  JoinRequest,
  JoinRequestStatus,
  LibraryAccessRole,
  LibrarySettings,
  PaymentClaim,
  PaymentClaimStatus,
  PaymentMethod,
  PaymentRecord,
  PublicLibraryInfo,
  SeatRow,
  Shift,
  ShiftConfig,
  StaffMember,
  StaffPermissions,
  StaffStatus,
  Student,
  SubscriptionInfo,
  SubscriptionPlan,
  WaitingEntry,
} from "./types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback UUID v4 format
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// --- DB Row Types (snake_case from Postgres) ---

interface LibraryRow {
  id: string;
  owner_id: string;
  name: string;
  area: string;
  city: string | null;
  owner_name: string | null;
  owner_phone: string;
  upi_id: string;
  whatsapp_template?: string | null;
  join_code?: string | null;
  report_day?: number | null;
  kiosk_pin?: string | null;
  google_review_url?: string | null;
  notice_text?: string | null;
  notice_updated_at?: string | null;
}

interface BlockRow {
  id: string;
  library_id: string;
  name: string;
  seat_prefix: string;
  seat_start: number;
  seat_count: number;
  seats_per_row: number;
  disabled_seats: number[] | null;
  layout?: SeatRow[] | null;
  extra_seats?: ExtraSeat[] | null;
  seat_sections?: Record<string, string> | null;
}

interface ShiftRow {
  id: string;
  library_id: string;
  name: string;
  start_time: string;
  end_time: string;
  default_fee: number;
}

interface StudentRow {
  id: string;
  library_id: string;
  block_id: string;
  seat_number: number;
  shift_id: string;
  name: string;
  phone: string;
  monthly_fee: number;
  join_date: string;
  due_date: string;
  left_date?: string | null;
  exam_target: string;
  exam_name?: string | null;
  exam_date?: string | null;
  daily_goal_minutes?: number | null;
  gender?: string | null;
  notes: string | null;
  status: string;
  portal_token?: string | null;
  paid_towards_due?: number | null;
  discount_amount?: number | null;
  discount_reason?: string | null;
  claims_disabled?: boolean | null;
}

interface AttendanceDbRow {
  id: string;
  library_id: string;
  student_id: string;
  attendance_date: string;
  check_in: string;
  check_out: string | null;
  source: string;
  flagged?: boolean | null;
  flag_reason?: string | null;
}

interface PaymentRow {
  id: string;
  library_id: string;
  student_id: string | null;
  student_name: string;
  block_id: string | null;
  seat_number: number | null;
  shift_id: string;
  amount: number;
  method: string;
  paid_on: string;
  month_label: string;
  receipt_no?: string | null;
  note?: string | null;
  due_date_snapshot?: string | null;
  discount_amount?: number | null;
  is_partial?: boolean | null;
  utr_ref?: string | null;
  collected_by_name?: string | null;
  collected_by_id?: string | null;
}

interface StaffDbRow {
  id: string;
  library_id: string;
  user_id: string | null;
  email: string;
  name: string;
  permissions: unknown;
  status: string;
  created_at: string;
  accepted_at: string | null;
}

interface PaymentClaimRow {
  id: string;
  library_id: string;
  student_id: string;
  amount: number;
  utr_ref: string | null;
  note: string | null;
  status: string;
  reject_reason: string | null;
  payment_id: string | null;
  created_at: string;
  decided_at: string | null;
  expires_at?: string | null;
}

interface WaitingRow {
  id: string;
  library_id: string;
  name: string;
  phone: string;
  preferred_shift_id: string;
  exam_target: string;
  requested_date: string;
  budget_fee: number;
  gender?: string | null;
  notes: string | null;
}

interface JoinRequestRow {
  id: string;
  library_id: string;
  name: string;
  phone: string;
  preferred_shift_id: string;
  exam_target: string;
  gender?: string | null;
  preferred_join_date: string;
  notes: string | null;
  status: string;
  decided_student_id: string | null;
  decided_at: string | null;
  created_at: string;
}

interface SubscriptionRow {
  library_id: string;
  plan: string;
  trial_ends_at: string;
  current_period_end: string | null;
  created_at?: string;
  updated_at?: string;
}

// --- Mappers ---

function mapBlock(row: BlockRow): Block {
  const layout =
    Array.isArray(row.layout) && row.layout.length > 0 ? row.layout : undefined;
  const extraSeats =
    Array.isArray(row.extra_seats) && row.extra_seats.length > 0
      ? row.extra_seats
      : undefined;
  const seatSections =
    row.seat_sections && typeof row.seat_sections === "object"
      ? row.seat_sections
      : undefined;
  return {
    id: row.id,
    name: row.name,
    seatPrefix: row.seat_prefix ?? "",
    seatStart: row.seat_start,
    seatCount: row.seat_count,
    seatsPerRow: row.seats_per_row,
    disabledSeats: Array.isArray(row.disabled_seats) ? row.disabled_seats : [],
    ...(layout ? { layout } : {}),
    ...(extraSeats ? { extraSeats } : {}),
    ...(seatSections ? { seatSections } : {}),
  };
}

function mapShift(row: ShiftRow): ShiftConfig {
  return {
    id: row.id as Shift,
    name: row.name,
    startTime: row.start_time,
    endTime: row.end_time,
    defaultFee: row.default_fee,
  };
}

function mapGender(val: string | null | undefined): Gender | undefined {
  if (val === "male" || val === "female" || val === "other") return val;
  return undefined;
}

function mapStudent(row: StudentRow): Student {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    blockId: row.block_id,
    seatNumber: row.seat_number,
    seatId: makeSeatId(row.block_id, row.seat_number),
    shift: row.shift_id as Shift,
    monthlyFee: row.monthly_fee,
    joinDate: row.join_date,
    feeDueDate: resolveMonthlyDueDate(row.join_date, row.due_date),
    leftDate: row.left_date ?? undefined,
    examTarget: row.exam_target as ExamTarget,
    examName: row.exam_name ?? undefined,
    examDate: row.exam_date ?? undefined,
    dailyGoalMinutes:
      typeof row.daily_goal_minutes === "number"
        ? row.daily_goal_minutes
        : undefined,
    gender: mapGender(row.gender),
    notes: row.notes ?? undefined,
    portalToken: row.portal_token ?? undefined,
    paidTowardsDue:
      typeof row.paid_towards_due === "number" ? row.paid_towards_due : 0,
    discountAmount:
      typeof row.discount_amount === "number" ? row.discount_amount : 0,
    discountReason: row.discount_reason ?? undefined,
    claimsDisabled: Boolean(row.claims_disabled),
  };
}

function mapAttendance(row: AttendanceDbRow): AttendanceRecord {
  const source: AttendanceSource =
    row.source === "manual" || row.source === "kiosk" ? row.source : "qr";
  return {
    id: row.id,
    studentId: row.student_id,
    attendanceDate: row.attendance_date,
    checkIn: row.check_in,
    checkOut: row.check_out,
    source,
    flagged: Boolean(row.flagged),
    flagReason: row.flag_reason ?? null,
  };
}

export async function loadAttendance(
  supabase: SupabaseClient,
  libraryId: string
): Promise<AttendanceRecord[]> {
  const { data, error } = await supabase
    .from("attendance")
    .select("*")
    .eq("library_id", libraryId)
    .order("check_in", { ascending: false })
    .limit(1000);
  if (error) {
    // Gracefully handle case where migration 0008 hasn't been applied yet
    return [];
  }
  return ((data ?? []) as AttendanceDbRow[]).map(mapAttendance);
}

function mapPayment(row: PaymentRow): PaymentRecord {
  const blockId = row.block_id ?? "";
  const seatNumber = row.seat_number ?? 0;
  return {
    id: row.id,
    studentId: row.student_id ?? "",
    studentName: row.student_name,
    blockId,
    seatNumber,
    seatId: makeSeatId(blockId, seatNumber),
    shift: row.shift_id as Shift,
    amount: row.amount,
    paidDate: row.paid_on,
    monthLabel: row.month_label,
    method: (row.method === "Cash" ? "Cash" : "UPI") as PaymentMethod,
    receiptNo: row.receipt_no ?? undefined,
    note: row.note ?? undefined,
    dueDateSnapshot: row.due_date_snapshot ?? undefined,
    discountAmount:
      typeof row.discount_amount === "number" ? row.discount_amount : undefined,
    isPartial: Boolean(row.is_partial),
    utrRef: row.utr_ref ?? undefined,
    collectedByName: row.collected_by_name ?? undefined,
    collectedById: row.collected_by_id ?? undefined,
  };
}

function mapStaffMember(row: StaffDbRow): StaffMember {
  const status: StaffStatus =
    row.status === "active" || row.status === "disabled"
      ? row.status
      : "invited";
  return {
    id: row.id,
    libraryId: row.library_id,
    userId: row.user_id ?? undefined,
    email: row.email,
    name: row.name,
    permissions: normalizePermissions(row.permissions),
    status,
    createdAt: row.created_at,
    acceptedAt: row.accepted_at ?? undefined,
  };
}

export async function loadLibraryStaff(
  supabase: SupabaseClient,
  libraryId: string
): Promise<StaffMember[]> {
  const { data, error } = await supabase
    .from("library_staff")
    .select("*")
    .eq("library_id", libraryId)
    .order("created_at", { ascending: true });
  if (error) {
    // Gracefully handle case where migration 0010 hasn't been applied yet
    return [];
  }
  return ((data ?? []) as StaffDbRow[]).map(mapStaffMember);
}

export async function inviteStaffMember(
  supabase: SupabaseClient,
  libraryId: string,
  invitedBy: string,
  input: { name: string; email: string; permissions: StaffPermissions }
): Promise<StaffMember> {
  const { data, error } = await supabase
    .from("library_staff")
    .insert({
      library_id: libraryId,
      email: input.email.trim().toLowerCase(),
      name: input.name.trim(),
      permissions: input.permissions,
      status: "invited",
      invited_by: invitedBy,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapStaffMember(data as StaffDbRow);
}

export async function updateStaffMember(
  supabase: SupabaseClient,
  libraryId: string,
  staffId: string,
  patch: {
    name?: string;
    permissions?: StaffPermissions;
    status?: StaffStatus;
  }
): Promise<StaffMember> {
  const payload: Record<string, unknown> = {};
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.permissions !== undefined) payload.permissions = patch.permissions;
  if (patch.status !== undefined) payload.status = patch.status;

  const { data, error } = await supabase
    .from("library_staff")
    .update(payload)
    .eq("library_id", libraryId)
    .eq("id", staffId)
    .select("*")
    .single();
  if (error) throw error;
  return mapStaffMember(data as StaffDbRow);
}

export async function removeStaffMember(
  supabase: SupabaseClient,
  libraryId: string,
  staffId: string
): Promise<void> {
  const { error } = await supabase
    .from("library_staff")
    .delete()
    .eq("library_id", libraryId)
    .eq("id", staffId);
  if (error) throw error;
}

function mapPaymentClaim(
  row: PaymentClaimRow,
  studentMap: Map<string, Student>
): PaymentClaim {
  const st = studentMap.get(row.student_id);
  const status: PaymentClaimStatus =
    row.status === "approved" ||
    row.status === "rejected" ||
    row.status === "expired"
      ? row.status
      : "pending";
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: st?.name ?? "Student",
    shift: st?.shift,
    amount: row.amount,
    utrRef: row.utr_ref ?? undefined,
    note: row.note ?? undefined,
    status,
    rejectReason: row.reject_reason ?? undefined,
    paymentId: row.payment_id ?? undefined,
    createdAt: row.created_at,
    decidedAt: row.decided_at ?? undefined,
    expiresAt: row.expires_at ?? undefined,
  };
}

export async function loadPaymentClaims(
  supabase: SupabaseClient,
  libraryId: string,
  students: Student[]
): Promise<PaymentClaim[]> {
  const { data, error } = await supabase
    .from("payment_claims")
    .select("*")
    .eq("library_id", libraryId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    // Gracefully handle case where migration 0009 hasn't been applied yet
    return [];
  }
  const map = new Map(students.map((s) => [s.id, s]));
  return ((data ?? []) as PaymentClaimRow[]).map((r) =>
    mapPaymentClaim(r, map)
  );
}

function mapWaiting(row: WaitingRow): WaitingEntry {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    preferredShift: row.preferred_shift_id as Shift,
    examTarget: row.exam_target as ExamTarget,
    requestedDate: row.requested_date,
    budgetFee: row.budget_fee,
    gender: mapGender(row.gender),
    notes: row.notes ?? undefined,
  };
}

function mapJoinRequest(row: JoinRequestRow): JoinRequest {
  const status: JoinRequestStatus =
    row.status === "approved" ||
    row.status === "rejected" ||
    row.status === "blocked"
      ? row.status
      : "pending";
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    preferredShift: row.preferred_shift_id as Shift,
    examTarget: row.exam_target as ExamTarget,
    gender: mapGender(row.gender),
    preferredJoinDate: row.preferred_join_date,
    notes: row.notes ?? undefined,
    status,
    createdAt: row.created_at,
    decidedAt: row.decided_at ?? undefined,
    decidedStudentId: row.decided_student_id ?? undefined,
  };
}

export async function loadJoinRequests(
  supabase: SupabaseClient,
  libraryId: string
): Promise<JoinRequest[]> {
  const { data, error } = await supabase
    .from("join_requests")
    .select("*")
    .eq("library_id", libraryId)
    .order("created_at", { ascending: false });
  if (error) {
    // Gracefully handle case where migration 0006 hasn't been applied yet
    return [];
  }
  return ((data ?? []) as JoinRequestRow[]).map(mapJoinRequest);
}

function mapSubscription(row: SubscriptionRow): SubscriptionInfo {
  const plan: SubscriptionPlan =
    row.plan === "standard" || row.plan === "basic" || row.plan === "pro"
      ? row.plan
      : "trial";
  return {
    libraryId: row.library_id,
    plan,
    trialEndsAt: row.trial_ends_at,
    currentPeriodEnd: row.current_period_end,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function loadSubscription(
  supabase: SupabaseClient,
  libraryId: string
): Promise<SubscriptionInfo | null> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("library_id", libraryId)
    .maybeSingle();

  if (error) {
    // Gracefully handle case where migration 0003 hasn't been applied yet
    return null;
  }
  if (!data) return null;
  return mapSubscription(data as SubscriptionRow);
}

const SHIFT_ORDER: Record<string, number> = {
  morning: 0,
  evening: 1,
  full_day: 2,
};

export interface LoadedLibrary {
  libraryId: string;
  role: LibraryAccessRole;
  staffRecord?: StaffMember;
  state: AppState;
  subscription: SubscriptionInfo | null;
}

export interface AccessibleLibrariesResult {
  libraries: AccessibleLibrarySummary[];
  hasDisabledStaffRecord: boolean;
}

/**
 * Claims any pending staff invites matching the current user's verified JWT email,
 * then returns all libraries the user owns or is an active staff member of.
 */
export async function loadAccessibleLibraries(
  supabase: SupabaseClient,
  userId: string
): Promise<AccessibleLibrariesResult> {
  // Attempt to auto-link invited staff rows matching user's email (ignore if 0010 not applied yet)
  try {
    await supabase.rpc("claim_staff_invites");
  } catch {
    // ignore gracefully before migration 0010 is applied
  }

  const [ownedRes, staffRes] = await Promise.all([
    supabase
      .from("libraries")
      .select("id, name, area, city")
      .eq("owner_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("library_staff")
      .select("id, library_id, user_id, email, name, permissions, status, created_at, accepted_at")
      .eq("user_id", userId),
  ]);

  if (ownedRes.error) throw ownedRes.error;

  const ownedRows = (ownedRes.data ?? []) as {
    id: string;
    name: string;
    area: string;
    city: string | null;
  }[];

  const ownedIds = new Set(ownedRows.map((l) => l.id));
  const libraries: AccessibleLibrarySummary[] = ownedRows.map((l) => ({
    id: l.id,
    name: l.name,
    area: l.area,
    city: l.city ?? "Patna",
    role: "owner",
  }));

  let hasDisabledStaffRecord = false;

  if (!staffRes.error && Array.isArray(staffRes.data)) {
    const staffMembers = (staffRes.data as StaffDbRow[]).map(mapStaffMember);
    hasDisabledStaffRecord = staffMembers.some((s) => s.status === "disabled");

    const activeStaff = staffMembers.filter(
      (s) => s.status === "active" && s.libraryId && !ownedIds.has(s.libraryId)
    );

    if (activeStaff.length > 0) {
      const staffLibIds = activeStaff
        .map((s) => s.libraryId)
        .filter((id): id is string => Boolean(id));
      const { data: staffLibs } = await supabase
        .from("libraries")
        .select("id, name, area, city")
        .in("id", staffLibIds);

      const staffLibMap = new Map(
        (
          (staffLibs ?? []) as {
            id: string;
            name: string;
            area: string;
            city: string | null;
          }[]
        ).map((l) => [l.id, l])
      );

      for (const sm of activeStaff) {
        if (!sm.libraryId) continue;
        const lib = staffLibMap.get(sm.libraryId);
        if (!lib) continue;
        libraries.push({
          id: lib.id,
          name: lib.name,
          area: lib.area,
          city: lib.city ?? "Patna",
          role: "staff",
          staffRecord: sm,
        });
      }
    }
  }

  return { libraries, hasDisabledStaffRecord };
}

/**
 * Loads a specific library by ID for an owner or active staff member.
 * Tables blocked by RLS for a staff member's permissions resolve cleanly to [].
 */
export async function loadLibraryStateById(
  supabase: SupabaseClient,
  libraryId: string,
  role: LibraryAccessRole,
  staffRecord?: StaffMember
): Promise<LoadedLibrary | null> {
  const { data: libData, error: libErr } = await supabase
    .from("libraries")
    .select("*")
    .eq("id", libraryId)
    .maybeSingle();

  if (libErr) throw libErr;
  if (!libData) return null;

  const library = libData as LibraryRow;
  const isOwner = role === "owner";

  const [
    blocksRes,
    shiftsRes,
    studentsRes,
    paymentsRes,
    waitingRes,
    subscription,
    joinRequests,
    attendance,
    staffList,
    expensesList,
  ] = await Promise.all([
    supabase
      .from("blocks")
      .select("*")
      .eq("library_id", libraryId)
      .order("created_at", { ascending: true }),
    supabase.from("shifts").select("*").eq("library_id", libraryId),
    supabase
      .from("students")
      .select("*")
      .eq("library_id", libraryId)
      .order("created_at", { ascending: true }),
    supabase
      .from("payments")
      .select("*")
      .eq("library_id", libraryId)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("waiting_list")
      .select("*")
      .eq("library_id", libraryId)
      .order("created_at", { ascending: true }),
    loadSubscription(supabase, libraryId),
    loadJoinRequests(supabase, libraryId),
    loadAttendance(supabase, libraryId),
    isOwner ? loadLibraryStaff(supabase, libraryId) : Promise.resolve([]),
    loadExpenses(supabase, libraryId),
  ]);

  if (blocksRes.error) throw blocksRes.error;
  if (shiftsRes.error) throw shiftsRes.error;
  if (studentsRes.error) throw studentsRes.error;

  const blocks = ((blocksRes.data ?? []) as BlockRow[]).map(mapBlock);
  const shifts = ((shiftsRes.data ?? []) as ShiftRow[])
    .map(mapShift)
    .sort((a, b) => (SHIFT_ORDER[a.id] ?? 9) - (SHIFT_ORDER[b.id] ?? 9));

  const settings: LibrarySettings = {
    libraryName: library.name,
    area: library.area,
    city: library.city ?? "Patna",
    ownerName: library.owner_name ?? undefined,
    ownerPhone: library.owner_phone ?? "",
    upiId: library.upi_id ?? "",
    whatsappTemplate: library.whatsapp_template ?? undefined,
    joinCode: library.join_code ?? undefined,
    reportDay: typeof library.report_day === "number" ? library.report_day : 0,
    kioskPin: library.kiosk_pin ?? undefined,
    googleReviewUrl: library.google_review_url ?? undefined,
    noticeText: library.notice_text ?? undefined,
    noticeUpdatedAt: library.notice_updated_at ?? undefined,
    blocks,
    shifts,
  };

  const allStudentRows = (studentsRes.data ?? []) as StudentRow[];
  const activeStudents = allStudentRows
    .filter((r) => r.status !== "inactive")
    .map(mapStudent);
  const leftStudents = allStudentRows
    .filter((r) => r.status === "inactive")
    .map(mapStudent);

  const payments = paymentsRes.error
    ? []
    : ((paymentsRes.data ?? []) as PaymentRow[]).map(mapPayment);
  const waitingList = waitingRes.error
    ? []
    : ((waitingRes.data ?? []) as WaitingRow[]).map(mapWaiting);

  const paymentClaims = await loadPaymentClaims(supabase, libraryId, [
    ...activeStudents,
    ...leftStudents,
  ]);

  return {
    libraryId,
    role,
    staffRecord,
    subscription,
    state: {
      settings,
      students: activeStudents,
      leftStudents,
      payments,
      paymentClaims,
      waitingList,
      joinRequests,
      attendance,
      staff: staffList,
      expenses: expensesList,
    },
  };
}

/**
 * Loads the logged-in owner's first library and all related rows.
 * Returns null if the owner hasn't completed onboarding yet.
 */
export async function loadLibraryState(
  supabase: SupabaseClient,
  userId: string
): Promise<LoadedLibrary | null> {
  const { libraries } = await loadAccessibleLibraries(supabase, userId);
  if (libraries.length === 0) return null;
  const first = libraries[0];
  return loadLibraryStateById(supabase, first.id, first.role, first.staffRecord);
}

export interface OnboardingInput {
  libraryName: string;
  area: string;
  city?: string;
  ownerName?: string;
  ownerPhone: string;
  upiId: string;
  blockName: string;
  seatPrefix: string;
  seatStart: number;
  seatCount: number;
  seatsPerRow: number;
  layout?: SeatRow[];
  seatSections?: Record<string, string>;
  shifts: ShiftConfig[];
}

/**
 * Creates the initial library, first block, and default shifts for a new owner.
 */
export async function createLibraryFromOnboarding(
  supabase: SupabaseClient,
  userId: string,
  input: OnboardingInput
): Promise<LoadedLibrary> {
  const { data: libData, error: libErr } = await supabase
    .from("libraries")
    .insert({
      owner_id: userId,
      name: input.libraryName.trim(),
      area: input.area.trim(),
      city: input.city?.trim() || "Patna",
      owner_name: input.ownerName?.trim() || null,
      owner_phone: input.ownerPhone.trim(),
      upi_id: input.upiId.trim(),
      join_code: generateJoinCode(input.libraryName),
    })
    .select("*")
    .single();

  if (libErr) throw libErr;
  const library = libData as LibraryRow;

  const blockPayload: Record<string, unknown> = {
    library_id: library.id,
    name: input.blockName.trim() || "Hall A",
    seat_prefix: input.seatPrefix.trim(),
    seat_start: input.seatStart,
    seat_count: input.seatCount,
    seats_per_row: input.seatsPerRow,
    disabled_seats: [],
    layout: input.layout && input.layout.length > 0 ? input.layout : null,
    seat_sections: input.seatSections ?? {},
  };

  const { data: blockData, error: blockErr } = await supabase
    .from("blocks")
    .insert(blockPayload)
    .select("*")
    .single();

  if (blockErr) throw blockErr;

  const shiftRows = input.shifts.map((s) => ({
    id: s.id,
    library_id: library.id,
    name: s.name.trim() || s.id,
    start_time: s.startTime,
    end_time: s.endTime,
    default_fee: s.defaultFee,
  }));

  const { data: shiftsData, error: shiftErr } = await supabase
    .from("shifts")
    .insert(shiftRows)
    .select("*");

  if (shiftErr) throw shiftErr;

  const block = mapBlock(blockData as BlockRow);
  const shifts = ((shiftsData ?? []) as ShiftRow[])
    .map(mapShift)
    .sort((a, b) => (SHIFT_ORDER[a.id] ?? 9) - (SHIFT_ORDER[b.id] ?? 9));

  const subscription = await loadSubscription(supabase, library.id);

  return {
    libraryId: library.id,
    role: "owner",
    subscription,
    state: {
      settings: {
        libraryName: library.name,
        area: library.area,
        city: library.city ?? "Patna",
        ownerName: library.owner_name ?? undefined,
        ownerPhone: library.owner_phone ?? "",
        upiId: library.upi_id ?? "",
        whatsappTemplate: library.whatsapp_template ?? undefined,
        joinCode: library.join_code ?? undefined,
        reportDay: typeof library.report_day === "number" ? library.report_day : 0,
        kioskPin: library.kiosk_pin ?? undefined,
        googleReviewUrl: library.google_review_url ?? undefined,
        noticeText: library.notice_text ?? undefined,
        noticeUpdatedAt: library.notice_updated_at ?? undefined,
        blocks: [block],
        shifts,
      },
      students: [],
      payments: [],
      waitingList: [],
      staff: [],
    },
  };
}

/**
 * Persists updated LibrarySettings (profile + blocks + shifts).
 * Ensures newly added blocks get valid Postgres UUIDs and returns the
 * normalized LibrarySettings so local UI state stays in sync.
 */
export async function saveSettings(
  supabase: SupabaseClient,
  libraryId: string,
  next: LibrarySettings,
  prev: LibrarySettings
): Promise<LibrarySettings> {
  const baseUpdate = {
    name: next.libraryName,
    area: next.area,
    city: next.city ?? "Patna",
    owner_name: next.ownerName ?? null,
    owner_phone: next.ownerPhone,
    upi_id: next.upiId,
    whatsapp_template: next.whatsappTemplate?.trim() || null,
    report_day: typeof next.reportDay === "number" ? next.reportDay : 0,
    kiosk_pin: next.kioskPin?.trim() ? next.kioskPin.trim() : null,
  };

  const { error: libErr } = await supabase
    .from("libraries")
    .update({
      ...baseUpdate,
      google_review_url: next.googleReviewUrl?.trim() || null,
      notice_text: next.noticeText?.trim() || null,
      notice_updated_at: next.noticeText?.trim()
        ? next.noticeUpdatedAt || new Date().toISOString()
        : null,
    })
    .eq("id", libraryId);

  if (libErr && libErr.message?.toLowerCase().includes("column")) {
    const { error: fallbackErr } = await supabase
      .from("libraries")
      .update(baseUpdate)
      .eq("id", libraryId);
    if (fallbackErr) throw fallbackErr;
  } else if (libErr) {
    throw libErr;
  }

  // Normalize block IDs to UUIDs
  const normalizedBlocks: Block[] = next.blocks.map((b) =>
    isUuid(b.id) ? b : { ...b, id: makeUuid() }
  );

  // Upsert current blocks
  if (normalizedBlocks.length > 0) {
    const blockRows = normalizedBlocks.map((b) => ({
      id: b.id,
      library_id: libraryId,
      name: b.name,
      seat_prefix: b.seatPrefix,
      seat_start: b.seatStart,
      seat_count: b.seatCount,
      seats_per_row: b.seatsPerRow,
      disabled_seats: b.disabledSeats,
      layout: b.layout && b.layout.length > 0 ? b.layout : null,
      extra_seats: b.extraSeats && b.extraSeats.length > 0 ? b.extraSeats : [],
      seat_sections: b.seatSections ?? {},
    }));
    const { error: blockUpsertErr } = await supabase
      .from("blocks")
      .upsert(blockRows, { onConflict: "id" });
    if (blockUpsertErr) throw blockUpsertErr;
  }

  // Delete removed blocks
  const keptBlockIds = new Set(normalizedBlocks.map((b) => b.id));
  const deletedBlockIds = prev.blocks
    .filter((b) => isUuid(b.id) && !keptBlockIds.has(b.id))
    .map((b) => b.id);
  if (deletedBlockIds.length > 0) {
    const { error: blockDelErr } = await supabase
      .from("blocks")
      .delete()
      .eq("library_id", libraryId)
      .in("id", deletedBlockIds);
    if (blockDelErr) throw blockDelErr;
  }

  // Upsert current shifts
  if (next.shifts.length > 0) {
    const shiftRows = next.shifts.map((s) => ({
      id: s.id,
      library_id: libraryId,
      name: s.name,
      start_time: s.startTime,
      end_time: s.endTime,
      default_fee: s.defaultFee,
    }));
    const { error: shiftUpsertErr } = await supabase
      .from("shifts")
      .upsert(shiftRows, { onConflict: "library_id,id" });
    if (shiftUpsertErr) throw shiftUpsertErr;
  }

  // Delete removed shifts
  const keptShiftIds = new Set(next.shifts.map((s) => s.id));
  const deletedShiftIds = prev.shifts
    .filter((s) => !keptShiftIds.has(s.id))
    .map((s) => s.id);
  if (deletedShiftIds.length > 0) {
    const { error: shiftDelErr } = await supabase
      .from("shifts")
      .delete()
      .eq("library_id", libraryId)
      .in("id", deletedShiftIds);
    if (shiftDelErr) throw shiftDelErr;
  }

  return {
    ...next,
    blocks: normalizedBlocks,
  };
}

/**
 * Inserts or updates a student row. Uses a real UUID if the provided id isn't one.
 */
export async function upsertStudent(
  supabase: SupabaseClient,
  libraryId: string,
  student: Student
): Promise<Student> {
  const id = isUuid(student.id) ? student.id : makeUuid();
  const payload = {
    id,
    library_id: libraryId,
    block_id: student.blockId,
    seat_number: student.seatNumber,
    shift_id: student.shift,
    name: student.name,
    phone: student.phone,
    monthly_fee: student.monthlyFee,
    join_date: student.joinDate,
    due_date: student.feeDueDate,
    exam_target: student.examTarget,
    exam_name: student.examName?.trim() || null,
    exam_date: student.examDate?.trim() || null,
    daily_goal_minutes:
      typeof student.dailyGoalMinutes === "number"
        ? student.dailyGoalMinutes
        : null,
    gender: student.gender ?? null,
    notes: student.notes ?? null,
    status: "active",
  };

  const { data, error } = await supabase
    .from("students")
    .upsert(payload, { onConflict: "id" })
    .select("*")
    .single();

  if (error) throw error;
  return mapStudent(data as StudentRow);
}

/**
 * Marks a student inactive (frees the seat immediately via partial unique index)
 * and records left_date for monthly report tracking ("chhode hue students").
 * Past payments keep student_name safely.
 */
export async function deleteStudent(
  supabase: SupabaseClient,
  libraryId: string,
  studentId: string
): Promise<void> {
  const { error } = await supabase
    .from("students")
    .update({ status: "inactive", left_date: todayISO() })
    .eq("library_id", libraryId)
    .eq("id", studentId);

  if (error) throw error;
}

/**
 * Records a payment (full or partial) and updates the student's due date & balance counters.
 */
export async function recordPayment(
  supabase: SupabaseClient,
  libraryId: string,
  studentId: string,
  newDueDate: string,
  payment: PaymentRecord,
  cycleUpdate?: {
    paidTowardsDue: number;
    discountAmount: number;
    discountReason?: string;
  }
): Promise<PaymentRecord> {
  const stuPayload: Record<string, unknown> = { due_date: newDueDate };
  if (cycleUpdate) {
    stuPayload.paid_towards_due = cycleUpdate.paidTowardsDue;
    stuPayload.discount_amount = cycleUpdate.discountAmount;
    stuPayload.discount_reason = cycleUpdate.discountReason?.trim() || null;
  }

  const { error: stuErr } = await supabase
    .from("students")
    .update(stuPayload)
    .eq("library_id", libraryId)
    .eq("id", studentId);

  if (stuErr) throw stuErr;

  const paymentId = isUuid(payment.id) ? payment.id : makeUuid();
  const { data, error: payErr } = await supabase
    .from("payments")
    .insert({
      id: paymentId,
      library_id: libraryId,
      student_id: studentId,
      student_name: payment.studentName,
      block_id: isUuid(payment.blockId) ? payment.blockId : null,
      seat_number: payment.seatNumber,
      shift_id: payment.shift,
      amount: payment.amount,
      method: payment.method,
      paid_on: payment.paidDate,
      month_label: payment.monthLabel,
      note: payment.note?.trim() || null,
      due_date_snapshot: payment.dueDateSnapshot ?? null,
      discount_amount: payment.discountAmount ?? 0,
      is_partial: Boolean(payment.isPartial),
      utr_ref: payment.utrRef?.trim() || null,
      collected_by_name: payment.collectedByName?.trim() || null,
      collected_by_id:
        payment.collectedById && isUuid(payment.collectedById)
          ? payment.collectedById
          : null,
    })
    .select("*")
    .single();

  if (payErr) throw payErr;
  return mapPayment(data as PaymentRow);
}

/**
 * Updates a student's discount/waiver for the current billing cycle.
 */
export async function updateStudentDiscount(
  supabase: SupabaseClient,
  libraryId: string,
  studentId: string,
  update: {
    dueDate: string;
    paidTowardsDue: number;
    discountAmount: number;
    discountReason?: string;
  }
): Promise<void> {
  const { error } = await supabase
    .from("students")
    .update({
      due_date: update.dueDate,
      paid_towards_due: update.paidTowardsDue,
      discount_amount: update.discountAmount,
      discount_reason: update.discountReason?.trim() || null,
    })
    .eq("library_id", libraryId)
    .eq("id", studentId);

  if (error) throw error;
}

/**
 * Marks a student payment claim approved (linked to generated payment) or rejected.
 */
export async function updatePaymentClaimStatus(
  supabase: SupabaseClient,
  libraryId: string,
  claimId: string,
  status: "approved" | "rejected",
  opts?: { paymentId?: string; rejectReason?: string }
): Promise<void> {
  const { error } = await supabase
    .from("payment_claims")
    .update({
      status,
      decided_at: new Date().toISOString(),
      payment_id: opts?.paymentId ?? null,
      reject_reason: opts?.rejectReason?.trim() || null,
    })
    .eq("library_id", libraryId)
    .eq("id", claimId);

  if (error) throw error;
}

/**
 * Enables or disables online payment claims ("I have paid") for a specific student.
 */
export async function updateStudentClaimsDisabled(
  supabase: SupabaseClient,
  libraryId: string,
  studentId: string,
  disabled: boolean
): Promise<void> {
  const { error } = await supabase
    .from("students")
    .update({ claims_disabled: disabled })
    .eq("library_id", libraryId)
    .eq("id", studentId);

  if (error) throw error;
}

/**
 * Bulk inserts multiple students into a library (used by CSV/table bulk import).
 */
export async function bulkInsertStudents(
  supabase: SupabaseClient,
  libraryId: string,
  students: Student[]
): Promise<Student[]> {
  if (students.length === 0) return [];
  const rows = students.map((s) => ({
    id: isUuid(s.id) ? s.id : makeUuid(),
    library_id: libraryId,
    block_id: s.blockId,
    seat_number: s.seatNumber,
    shift_id: s.shift,
    name: s.name.trim(),
    phone: s.phone.trim(),
    monthly_fee: Math.max(0, Math.round(s.monthlyFee)),
    join_date: s.joinDate,
    due_date: s.feeDueDate,
    exam_target: s.examTarget || "Other",
    exam_name: s.examName?.trim() || null,
    exam_date: s.examDate?.trim() || null,
    gender: s.gender ?? null,
    notes: s.notes?.trim() || null,
    portal_token: s.portalToken || generatePortalToken(),
    status: "active",
  }));

  const { data, error } = await supabase
    .from("students")
    .insert(rows)
    .select("*");

  if (error) throw error;
  return ((data ?? []) as StudentRow[]).map(mapStudent);
}

/**
 * Adds a waiting list entry.
 */
export async function addWaitingEntry(
  supabase: SupabaseClient,
  libraryId: string,
  entry: WaitingEntry
): Promise<WaitingEntry> {
  const id = isUuid(entry.id) ? entry.id : makeUuid();
  const { data, error } = await supabase
    .from("waiting_list")
    .insert({
      id,
      library_id: libraryId,
      name: entry.name,
      phone: entry.phone,
      preferred_shift_id: entry.preferredShift,
      exam_target: entry.examTarget,
      requested_date: entry.requestedDate,
      budget_fee: entry.budgetFee,
      gender: entry.gender ?? null,
      notes: entry.notes ?? null,
    })
    .select("*")
    .single();

  if (error) throw error;
  return mapWaiting(data as WaitingRow);
}

/**
 * Removes a waiting list entry.
 */
export async function removeWaitingEntry(
  supabase: SupabaseClient,
  libraryId: string,
  id: string
): Promise<void> {
  const { error } = await supabase
    .from("waiting_list")
    .delete()
    .eq("library_id", libraryId)
    .eq("id", id);

  if (error) throw error;
}

// --- Phase 9: Join Request Owner & Public RPC Helpers ---

export async function updateJoinRequestStatus(
  supabase: SupabaseClient,
  libraryId: string,
  requestId: string,
  status: JoinRequestStatus,
  decidedStudentId?: string
): Promise<void> {
  const { error } = await supabase
    .from("join_requests")
    .update({
      status,
      decided_at: new Date().toISOString(),
      decided_student_id: decidedStudentId ?? null,
    })
    .eq("library_id", libraryId)
    .eq("id", requestId);
  if (error) throw error;
}

export async function deleteJoinRequest(
  supabase: SupabaseClient,
  libraryId: string,
  requestId: string
): Promise<void> {
  const { error } = await supabase
    .from("join_requests")
    .delete()
    .eq("library_id", libraryId)
    .eq("id", requestId);
  if (error) throw error;
}

export async function fetchPublicLibraryByJoinCode(
  supabase: SupabaseClient,
  joinCode: string
): Promise<PublicLibraryInfo | null> {
  const { data, error } = await supabase.rpc(
    "get_public_library_by_join_code",
    { p_code: joinCode }
  );
  if (error || !data) return null;
  const obj = data as Record<string, unknown>;
  if (typeof obj.id !== "string" || typeof obj.name !== "string") return null;
  return {
    id: obj.id,
    joinCode: typeof obj.joinCode === "string" ? obj.joinCode : joinCode,
    name: obj.name,
    area: typeof obj.area === "string" ? obj.area : "",
    city: typeof obj.city === "string" ? obj.city : "Patna",
    ownerPhone: typeof obj.ownerPhone === "string" ? obj.ownerPhone : "",
    shifts: Array.isArray(obj.shifts) ? (obj.shifts as ShiftConfig[]) : [],
  };
}

export type SubmitJoinRequestResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "invalid_name"
        | "invalid_phone"
        | "invalid_shift"
        | "library_not_found"
        | "blocked"
        | "duplicate_pending"
        | "unknown";
    };

export async function submitPublicJoinRequest(
  supabase: SupabaseClient,
  params: {
    joinCode: string;
    name: string;
    phone: string;
    shift: Shift;
    examTarget: ExamTarget;
    gender?: Gender;
    preferredJoinDate: string;
    notes?: string;
  }
): Promise<SubmitJoinRequestResult> {
  const { data, error } = await supabase.rpc("submit_join_request", {
    p_code: params.joinCode,
    p_name: params.name,
    p_phone: params.phone,
    p_shift: params.shift,
    p_exam: params.examTarget,
    p_gender: params.gender ?? null,
    p_join_date: params.preferredJoinDate,
    p_notes: params.notes ?? null,
  });
  if (error) return { ok: false, error: "unknown" };
  const obj = (data ?? {}) as { ok?: boolean; error?: string };
  if (obj.ok) return { ok: true };
  return {
    ok: false,
    error: (obj.error as SubmitJoinRequestResult extends { ok: false; error: infer E } ? E : never) ?? "unknown",
  };
}

// --- Phase 11: Attendance & Student Portal Owner Helpers ---

export async function recordManualCheckIn(
  supabase: SupabaseClient,
  libraryId: string,
  studentId: string,
  attendanceDate: string,
  source: AttendanceSource = "manual"
): Promise<AttendanceRecord> {
  const { data, error } = await supabase
    .from("attendance")
    .insert({
      library_id: libraryId,
      student_id: studentId,
      attendance_date: attendanceDate,
      check_in: new Date().toISOString(),
      check_out: null,
      source,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapAttendance(data as AttendanceDbRow);
}

export async function recordManualCheckOut(
  supabase: SupabaseClient,
  libraryId: string,
  attendanceId: string
): Promise<AttendanceRecord> {
  const { data, error } = await supabase
    .from("attendance")
    .update({ check_out: new Date().toISOString() })
    .eq("library_id", libraryId)
    .eq("id", attendanceId)
    .select("*")
    .single();
  if (error) throw error;
  return mapAttendance(data as AttendanceDbRow);
}

export async function resetStudentPortalToken(
  supabase: SupabaseClient,
  libraryId: string,
  studentId: string
): Promise<string> {
  const nextToken = makeUuid().replace(/-/g, "");
  const { error } = await supabase
    .from("students")
    .update({ portal_token: nextToken })
    .eq("library_id", libraryId)
    .eq("id", studentId);
  if (error) throw error;
  return nextToken;
}

// --- Phase 14: Expenses Helpers ---

interface ExpenseDbRow {
  id: string;
  library_id: string;
  category: string;
  amount: number;
  expense_date: string;
  note: string | null;
  created_by_id: string | null;
  created_by_name: string | null;
  created_at: string;
}

function mapExpense(row: ExpenseDbRow): ExpenseRecord {
  const validCategories: ExpenseCategory[] = [
    "rent",
    "electricity",
    "staff_salary",
    "internet",
    "other",
  ];
  const category: ExpenseCategory = validCategories.includes(
    row.category as ExpenseCategory
  )
    ? (row.category as ExpenseCategory)
    : "other";
  return {
    id: row.id,
    category,
    amount: row.amount,
    expenseDate: row.expense_date,
    note: row.note ?? undefined,
    createdById: row.created_by_id ?? undefined,
    createdByName: row.created_by_name ?? undefined,
    createdAt: row.created_at,
  };
}

export async function loadExpenses(
  supabase: SupabaseClient,
  libraryId: string
): Promise<ExpenseRecord[]> {
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("library_id", libraryId)
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) {
    // Gracefully handle case where migration 0011 hasn't been applied yet or staff lacks reports permission
    return [];
  }
  return ((data ?? []) as ExpenseDbRow[]).map(mapExpense);
}

export async function addExpense(
  supabase: SupabaseClient,
  libraryId: string,
  expense: Omit<ExpenseRecord, "id">
): Promise<ExpenseRecord> {
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      library_id: libraryId,
      category: expense.category,
      amount: Math.round(expense.amount),
      expense_date: expense.expenseDate,
      note: expense.note?.trim() || null,
      created_by_id: expense.createdById ?? null,
      created_by_name: expense.createdByName ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapExpense(data as ExpenseDbRow);
}

export async function updateExpense(
  supabase: SupabaseClient,
  libraryId: string,
  expense: ExpenseRecord
): Promise<ExpenseRecord> {
  const { data, error } = await supabase
    .from("expenses")
    .update({
      category: expense.category,
      amount: Math.round(expense.amount),
      expense_date: expense.expenseDate,
      note: expense.note?.trim() || null,
    })
    .eq("library_id", libraryId)
    .eq("id", expense.id)
    .select("*")
    .single();
  if (error) throw error;
  return mapExpense(data as ExpenseDbRow);
}

export async function deleteExpense(
  supabase: SupabaseClient,
  libraryId: string,
  expenseId: string
): Promise<void> {
  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("library_id", libraryId)
    .eq("id", expenseId);
  if (error) throw error;
}
