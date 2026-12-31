import { NextResponse } from "next/server";
import { computeStudentStudyStats } from "@/lib/attendance";
import { verifyStaticAttendanceCode } from "@/lib/attendance-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { AttendanceRecord } from "@/lib/types";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const joinCode = url.searchParams.get("code")?.trim();
  const staticCode = url.searchParams.get("c")?.trim();
  const rawPhone = url.searchParams.get("phone")?.replace(/\D/g, "").slice(-10) || "";
  const portalToken = url.searchParams.get("p")?.trim() || "";

  if (!joinCode || !staticCode) {
    return NextResponse.json({ ok: false, error: "invalid_qr" }, { status: 400 });
  }
  if (!portalToken && rawPhone.length !== 10) {
    return NextResponse.json({ ok: false, error: "invalid_phone" }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "service_unavailable" },
      { status: 503 }
    );
  }

  const { data: lib, error: libErr } = await admin
    .from("libraries")
    .select("id, name, attendance_secret")
    .ilike("join_code", joinCode)
    .maybeSingle();

  if (libErr || !lib || !lib.attendance_secret) {
    return NextResponse.json(
      { ok: false, error: "library_not_found" },
      { status: 404 }
    );
  }

  if (!verifyStaticAttendanceCode(lib.id, lib.attendance_secret, staticCode)) {
    return NextResponse.json({ ok: false, error: "code_replaced" }, { status: 403 });
  }

  let studentQuery = admin
    .from("students")
    .select("id, name, phone, block_id, seat_number, portal_token")
    .eq("library_id", lib.id)
    .eq("status", "active");

  if (portalToken) {
    studentQuery = studentQuery.eq("portal_token", portalToken);
  } else {
    studentQuery = studentQuery.eq("phone", rawPhone);
  }

  const { data: students, error: stuErr } = await studentQuery.limit(1);
  if (stuErr || !students || students.length === 0) {
    return NextResponse.json(
      { ok: false, error: "student_not_found" },
      { status: 404 }
    );
  }

  const student = students[0];
  const [blockRes, recentRes] = await Promise.all([
    admin
      .from("blocks")
      .select("seat_prefix")
      .eq("id", student.block_id)
      .maybeSingle(),
    admin
      .from("attendance")
      .select("id, student_id, attendance_date, check_in, check_out, source, flagged, flag_reason")
      .eq("library_id", lib.id)
      .eq("student_id", student.id)
      .order("check_in", { ascending: false })
      .limit(180),
  ]);

  const records: AttendanceRecord[] = (recentRes.data ?? []).map((r) => ({
    id: r.id,
    studentId: r.student_id,
    attendanceDate: r.attendance_date,
    checkIn: r.check_in,
    checkOut: r.check_out,
    source: r.source === "manual" || r.source === "kiosk" ? r.source : "qr",
    flagged: Boolean(r.flagged),
    flagReason: r.flag_reason ?? null,
  }));

  const stats = computeStudentStudyStats(student.id, records);
  const seatLabel = `${blockRes.data?.seat_prefix ?? ""}${student.seat_number}`;

  return NextResponse.json({
    ok: true,
    studentName: student.name,
    seatLabel,
    isInsideNow: stats.isInsideNow,
    todayMinutes: stats.todayMinutes,
    weekMinutes: stats.weekMinutes,
    streakDays: stats.streakDays,
    portalToken: student.portal_token || null,
  });
}
