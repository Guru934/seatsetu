import { NextResponse } from "next/server";
import { computeStudentStudyStats } from "@/lib/attendance";
import { verifyStaticAttendanceCode } from "@/lib/attendance-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AttendanceRecord } from "@/lib/types";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const LIMIT_PER_IP_TARGET = 20;
const LIMIT_PER_IP = 60;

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

  const clientIp = getClientIp(request);
  const targetKey = portalToken ? `t:${portalToken.slice(0, 16)}` : `p:${rawPhone}`;
  const perTarget = checkRateLimit(
    `att_status:${clientIp}:${targetKey}`,
    LIMIT_PER_IP_TARGET,
    RATE_WINDOW_MS
  );
  const perIp = checkRateLimit(
    `att_status_ip:${clientIp}`,
    LIMIT_PER_IP,
    RATE_WINDOW_MS
  );
  if (!perTarget.allowed || !perIp.allowed) {
    const retryAfter = Math.max(
      perTarget.retryAfterSeconds,
      perIp.retryAfterSeconds
    );
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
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
    .select("id, name, phone, block_id, seat_number, shift_id, portal_token")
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
  const [blockRes, shiftRes, recentRes] = await Promise.all([
    admin
      .from("blocks")
      .select("seat_prefix")
      .eq("id", student.block_id)
      .maybeSingle(),
    admin
      .from("shifts")
      .select("start_time, end_time")
      .eq("library_id", lib.id)
      .eq("id", student.shift_id)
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

  const shiftTiming = shiftRes.data
    ? {
        startTime: shiftRes.data.start_time,
        endTime: shiftRes.data.end_time,
      }
    : undefined;

  const stats = computeStudentStudyStats(
    student.id,
    records,
    undefined,
    shiftTiming
  );
  const seatLabel = `${blockRes.data?.seat_prefix ?? ""}${student.seat_number}`;

  const verifiedByToken = Boolean(portalToken);

  return NextResponse.json({
    ok: true,
    studentName: student.name,
    seatLabel,
    isInsideNow: stats.isInsideNow,
    todayMinutes: stats.todayMinutes,
    weekMinutes: stats.weekMinutes,
    streakDays: stats.streakDays,
    // Security: NEVER expose portal_token on phone-only lookup.
    // Only echo it back when caller already presented a valid portalToken.
    portalToken: verifiedByToken ? student.portal_token || null : null,
  });
}
