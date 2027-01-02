import { NextResponse } from "next/server";
import {
  computeSessionMinutes,
  computeStudentStudyStats,
  resolveEffectiveCheckOut,
} from "@/lib/attendance";
import { findRowForSeat } from "@/lib/layout";
import {
  getClaimExpiryISO,
  getEffectiveClaimStatus,
  getStudentBalanceSummary,
} from "@/lib/payments";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  AttendanceRecord,
  ExamTarget,
  PaymentClaimStatus,
  PaymentMethod,
  SeatRow,
  StudentPortalData,
} from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token?.trim();

  if (!cleanToken || cleanToken.length < 10) {
    return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "service_unavailable" },
      { status: 503 }
    );
  }

  // Strictly lookup single student by unique portal_token.
  // Ordered column fallbacks preserve 0012/0013 fields while 0017 is pending.
  const studentSelectAttempts = [
    "id, library_id, block_id, seat_number, shift_id, name, monthly_fee, join_date, due_date, exam_target, exam_name, exam_date, daily_goal_minutes, status, paid_towards_due, discount_amount, discount_reason, claims_disabled, review_done_at",
    "id, library_id, block_id, seat_number, shift_id, name, monthly_fee, join_date, due_date, exam_target, exam_name, exam_date, daily_goal_minutes, status, paid_towards_due, discount_amount, discount_reason, claims_disabled",
    "id, library_id, block_id, seat_number, shift_id, name, monthly_fee, join_date, due_date, exam_target, status, paid_towards_due, discount_amount, discount_reason",
  ];
  let student: Record<string, unknown> | null = null;
  for (let i = 0; i < studentSelectAttempts.length; i += 1) {
    const { data: row, error: stuErr } = await admin
      .from("students")
      .select(studentSelectAttempts[i])
      .eq("portal_token", cleanToken)
      .maybeSingle();

    if (stuErr && stuErr.message?.toLowerCase().includes("column") && i < studentSelectAttempts.length - 1) {
      continue;
    }
    if (stuErr || !row) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    student = row as unknown as Record<string, unknown>;
    break;
  }

  if (!student || student.status !== "active") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  let libRes = await admin
    .from("libraries")
    .select("name, join_code, area, city, owner_phone, upi_id, google_review_url, notice_text, notice_updated_at")
    .eq("id", String(student.library_id))
    .maybeSingle();

  if (libRes.error && libRes.error.message?.toLowerCase().includes("column")) {
    libRes = await admin
      .from("libraries")
      .select("name, join_code, area, city, owner_phone, upi_id")
      .eq("id", String(student.library_id))
      .maybeSingle() as typeof libRes;
  }

  const [blockRes, shiftRes, payRes, claimsRes, attRes] = await Promise.all([
    admin
      .from("blocks")
      .select("name, seat_prefix, seat_start, seat_count, seats_per_row, disabled_seats, layout")
      .eq("id", String(student.block_id))
      .maybeSingle(),
    admin
      .from("shifts")
      .select("name, start_time, end_time")
      .eq("library_id", String(student.library_id))
      .eq("id", String(student.shift_id))
      .maybeSingle(),
    admin
      .from("payments")
      .select(
        "id, receipt_no, amount, paid_on, month_label, method, note, due_date_snapshot, discount_amount, is_partial, utr_ref, collected_by_name"
      )
      .eq("library_id", String(student.library_id))
      .eq("student_id", String(student.id))
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(24),
    admin
      .from("payment_claims")
      .select("id, amount, utr_ref, note, status, reject_reason, payment_id, created_at, decided_at")
      .eq("library_id", String(student.library_id))
      .eq("student_id", String(student.id))
      .order("created_at", { ascending: false })
      .limit(10),
    admin
      .from("attendance")
      .select("id, student_id, attendance_date, check_in, check_out, source")
      .eq("library_id", String(student.library_id))
      .eq("student_id", String(student.id))
      .order("check_in", { ascending: false })
      .limit(120),
  ]);

  if (!libRes.data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const studentId = String(student.id);
  const studentBlockId = String(student.block_id);
  const studentSeatNumber = Number(student.seat_number);
  const studentShiftId = String(student.shift_id);

  let seatLabel = String(studentSeatNumber);
  if (blockRes.data) {
    seatLabel = `${blockRes.data.seat_prefix ?? ""}${studentSeatNumber}`;
    const layout = Array.isArray(blockRes.data.layout)
      ? (blockRes.data.layout as SeatRow[])
      : undefined;
    const row = findRowForSeat(
      {
        id: studentBlockId,
        name: blockRes.data.name,
        seatPrefix: blockRes.data.seat_prefix ?? "",
        seatStart: blockRes.data.seat_start,
        seatCount: blockRes.data.seat_count,
        seatsPerRow: blockRes.data.seats_per_row,
        disabledSeats: Array.isArray(blockRes.data.disabled_seats)
          ? blockRes.data.disabled_seats
          : [],
        layout,
      },
      studentSeatNumber
    );
    if (row) {
      seatLabel = `${seatLabel} · ${row.name}`;
    } else if (blockRes.data.name) {
      seatLabel = `${blockRes.data.name} ${seatLabel}`;
    }
  }

  const attendanceRecords: AttendanceRecord[] = (attRes.data ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    attendanceDate: r.attendance_date,
    checkIn: r.check_in,
    checkOut: r.check_out,
    source: r.source === "manual" || r.source === "kiosk" ? r.source : "qr",
  }));

  const shiftTiming = shiftRes.data
    ? {
        startTime: shiftRes.data.start_time,
        endTime: shiftRes.data.end_time,
      }
    : undefined;

  const stats = computeStudentStudyStats(
    studentId,
    attendanceRecords,
    undefined,
    shiftTiming
  );

  const balanceSummary = getStudentBalanceSummary({
    monthlyFee: Number(student.monthly_fee) || 0,
    paidTowardsDue: Number(student.paid_towards_due) || 0,
    discountAmount: Number(student.discount_amount) || 0,
    discountReason:
      typeof student.discount_reason === "string"
        ? student.discount_reason
        : undefined,
  });

  const libData = libRes.data as {
    name: string;
    join_code?: string | null;
    area: string;
    city: string | null;
    owner_phone: string | null;
    upi_id: string | null;
    google_review_url?: string | null;
    notice_text?: string | null;
    notice_updated_at?: string | null;
  };

  const payload: StudentPortalData = {
    libraryName: libData.name,
    joinCode:
      typeof libData.join_code === "string" && libData.join_code.trim()
        ? libData.join_code.trim()
        : undefined,
    area: libData.area,
    city: libData.city || "Patna",
    ownerPhone: libData.owner_phone || "",
    upiId: libData.upi_id || "",
    googleReviewUrl:
      typeof libData.google_review_url === "string" &&
      libData.google_review_url.trim()
        ? libData.google_review_url.trim()
        : undefined,
    noticeText:
      typeof libData.notice_text === "string" && libData.notice_text.trim()
        ? libData.notice_text.trim()
        : undefined,
    noticeUpdatedAt:
      typeof libData.notice_updated_at === "string" &&
      libData.notice_updated_at.trim()
        ? libData.notice_updated_at.trim()
        : undefined,
    student: {
      name: String(student.name ?? ""),
      seatLabel,
      shiftName: shiftRes.data?.name ?? studentShiftId,
      shiftTiming: shiftRes.data
        ? `${shiftRes.data.start_time}–${shiftRes.data.end_time}`
        : "",
      examTarget: (String(student.exam_target || "Other")) as ExamTarget,
      examName:
        typeof student.exam_name === "string" && student.exam_name.trim()
          ? student.exam_name.trim()
          : undefined,
      examDate:
        typeof student.exam_date === "string" && student.exam_date.trim()
          ? student.exam_date.trim()
          : undefined,
      dailyGoalMinutes:
        typeof student.daily_goal_minutes === "number"
          ? student.daily_goal_minutes
          : undefined,
      monthlyFee: balanceSummary.monthlyFee,
      feeDueDate: String(student.due_date ?? ""),
      joinDate: String(student.join_date ?? ""),
      paidTowardsDue: balanceSummary.paidTowardsDue,
      discountAmount: balanceSummary.discountAmount,
      discountReason: balanceSummary.discountReason,
      balanceDue: balanceSummary.balanceDue,
      claimsDisabled: Boolean(student.claims_disabled),
      reviewDoneAt:
        typeof student.review_done_at === "string" &&
        student.review_done_at.trim()
          ? student.review_done_at.trim()
          : undefined,
    },
    payments: (payRes.data ?? []).map((p) => ({
      id: p.id,
      receiptNo: p.receipt_no ?? undefined,
      amount: Number(p.amount) || 0,
      paidDate: p.paid_on,
      monthLabel: p.month_label,
      method: (p.method === "Cash" ? "Cash" : "UPI") as PaymentMethod,
      note: p.note ?? undefined,
      dueDateSnapshot: p.due_date_snapshot ?? undefined,
      discountAmount:
        typeof p.discount_amount === "number" ? p.discount_amount : undefined,
      isPartial: Boolean(p.is_partial),
      utrRef: p.utr_ref ?? undefined,
      collectedByName: p.collected_by_name ?? undefined,
    })),
    claims: claimsRes.error
      ? []
      : (claimsRes.data ?? []).map((c) => {
          const rawStatus = (
            c.status === "approved" ||
            c.status === "rejected" ||
            c.status === "expired"
              ? c.status
              : "pending"
          ) as PaymentClaimStatus;
          const expiresAt = getClaimExpiryISO({
            createdAt: c.created_at,
          });
          return {
            id: c.id,
            amount: Number(c.amount) || 0,
            utrRef: c.utr_ref ?? undefined,
            note: c.note ?? undefined,
            status: getEffectiveClaimStatus({
              status: rawStatus,
              createdAt: c.created_at,
              expiresAt,
            }),
            rejectReason: c.reject_reason ?? undefined,
            paymentId: c.payment_id ?? undefined,
            createdAt: c.created_at,
            decidedAt: c.decided_at ?? undefined,
            expiresAt,
          };
        }),
    studyStats: {
      todayMinutes: stats.todayMinutes,
      weekMinutes: stats.weekMinutes,
      monthMinutes: stats.monthMinutes,
      streakDays: stats.streakDays,
      attendedToday: stats.attendedToday,
      isInsideNow: stats.isInsideNow,
      activeCheckIn: stats.activeSession?.checkIn ?? null,
    },
    recentAttendance: attendanceRecords.slice(0, 14).map((r) => {
      const resolved = resolveEffectiveCheckOut(r, shiftTiming);
      return {
        id: r.id,
        date: r.attendanceDate,
        checkIn: r.checkIn,
        checkOut: resolved.checkOut,
        durationMinutes: computeSessionMinutes(r, undefined, shiftTiming),
        source: r.source,
      };
    }),
  };

  return NextResponse.json(payload);
}
