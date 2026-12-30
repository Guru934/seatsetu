import { NextResponse } from "next/server";
import {
  computeSessionMinutes,
  computeStudentStudyStats,
} from "@/lib/attendance";
import { findRowForSeat } from "@/lib/layout";
import { getStudentBalanceSummary } from "@/lib/payments";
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

  // Strictly lookup single student by unique portal_token
  const { data: student, error: stuErr } = await admin
    .from("students")
    .select(
      "id, library_id, block_id, seat_number, shift_id, name, monthly_fee, join_date, due_date, exam_target, status, paid_towards_due, discount_amount, discount_reason"
    )
    .eq("portal_token", cleanToken)
    .maybeSingle();

  if (stuErr || !student || student.status !== "active") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const [libRes, blockRes, shiftRes, payRes, claimsRes, attRes] = await Promise.all([
    admin
      .from("libraries")
      .select("name, area, city, owner_phone, upi_id")
      .eq("id", student.library_id)
      .maybeSingle(),
    admin
      .from("blocks")
      .select("name, seat_prefix, seat_start, seat_count, seats_per_row, disabled_seats, layout")
      .eq("id", student.block_id)
      .maybeSingle(),
    admin
      .from("shifts")
      .select("name, start_time, end_time")
      .eq("library_id", student.library_id)
      .eq("id", student.shift_id)
      .maybeSingle(),
    admin
      .from("payments")
      .select(
        "id, receipt_no, amount, paid_on, month_label, method, note, due_date_snapshot, discount_amount, is_partial, utr_ref, collected_by_name"
      )
      .eq("library_id", student.library_id)
      .eq("student_id", student.id)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(24),
    admin
      .from("payment_claims")
      .select("id, amount, utr_ref, note, status, reject_reason, payment_id, created_at, decided_at")
      .eq("library_id", student.library_id)
      .eq("student_id", student.id)
      .order("created_at", { ascending: false })
      .limit(10),
    admin
      .from("attendance")
      .select("id, student_id, attendance_date, check_in, check_out, source")
      .eq("library_id", student.library_id)
      .eq("student_id", student.id)
      .order("check_in", { ascending: false })
      .limit(120),
  ]);

  if (!libRes.data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  let seatLabel = String(student.seat_number);
  if (blockRes.data) {
    seatLabel = `${blockRes.data.seat_prefix ?? ""}${student.seat_number}`;
    const layout = Array.isArray(blockRes.data.layout)
      ? (blockRes.data.layout as SeatRow[])
      : undefined;
    const row = findRowForSeat(
      {
        id: student.block_id,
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
      student.seat_number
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

  const stats = computeStudentStudyStats(student.id, attendanceRecords);

  const balanceSummary = getStudentBalanceSummary({
    monthlyFee: Number(student.monthly_fee) || 0,
    paidTowardsDue: Number(student.paid_towards_due) || 0,
    discountAmount: Number(student.discount_amount) || 0,
    discountReason: student.discount_reason ?? undefined,
  });

  const payload: StudentPortalData = {
    libraryName: libRes.data.name,
    area: libRes.data.area,
    city: libRes.data.city || "Patna",
    ownerPhone: libRes.data.owner_phone || "",
    upiId: libRes.data.upi_id || "",
    student: {
      name: student.name,
      seatLabel,
      shiftName: shiftRes.data?.name ?? student.shift_id,
      shiftTiming: shiftRes.data
        ? `${shiftRes.data.start_time}–${shiftRes.data.end_time}`
        : "",
      examTarget: (student.exam_target || "Other") as ExamTarget,
      monthlyFee: balanceSummary.monthlyFee,
      feeDueDate: student.due_date,
      joinDate: student.join_date,
      paidTowardsDue: balanceSummary.paidTowardsDue,
      discountAmount: balanceSummary.discountAmount,
      discountReason: balanceSummary.discountReason,
      balanceDue: balanceSummary.balanceDue,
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
      : (claimsRes.data ?? []).map((c) => ({
          id: c.id,
          amount: Number(c.amount) || 0,
          utrRef: c.utr_ref ?? undefined,
          note: c.note ?? undefined,
          status: (c.status === "approved" || c.status === "rejected"
            ? c.status
            : "pending") as PaymentClaimStatus,
          rejectReason: c.reject_reason ?? undefined,
          paymentId: c.payment_id ?? undefined,
          createdAt: c.created_at,
          decidedAt: c.decided_at ?? undefined,
        })),
    studyStats: {
      todayMinutes: stats.todayMinutes,
      weekMinutes: stats.weekMinutes,
      monthMinutes: stats.monthMinutes,
      streakDays: stats.streakDays,
      isInsideNow: stats.isInsideNow,
      activeCheckIn: stats.activeSession?.checkIn ?? null,
    },
    recentAttendance: attendanceRecords.slice(0, 14).map((r) => ({
      id: r.id,
      date: r.attendanceDate,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      durationMinutes: computeSessionMinutes(r),
      source: r.source,
    })),
  };

  return NextResponse.json(payload);
}
