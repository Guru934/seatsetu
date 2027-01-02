import { NextResponse } from "next/server";
import {
  ATTEND_DEDUPE_WINDOW_MS,
  computeStudentStudyStats,
  evaluateShiftTimingFlag,
  getISTDateISO,
} from "@/lib/attendance";
import { verifyStaticAttendanceCode } from "@/lib/attendance-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AttendanceRecord } from "@/lib/types";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const LIMIT_PER_IP_TARGET = 10;
const LIMIT_PER_IP = 30;

export async function POST(request: Request) {
  let body: {
    code?: string;
    attendanceCode?: string;
    phone?: string;
    portalToken?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400 });
  }

  const joinCode = body.code?.trim();
  const staticCode = body.attendanceCode?.trim();
  const rawPhone = body.phone?.replace(/\D/g, "").slice(-10) || "";
  const portalToken = body.portalToken?.trim() || "";

  if (!joinCode || !staticCode) {
    return NextResponse.json({ ok: false, error: "invalid_qr" }, { status: 400 });
  }
  if (!portalToken && rawPhone.length !== 10) {
    return NextResponse.json({ ok: false, error: "invalid_phone" }, { status: 400 });
  }

  const clientIp = getClientIp(request);
  const targetKey = portalToken ? `t:${portalToken.slice(0, 16)}` : `p:${rawPhone}`;
  const perTarget = checkRateLimit(
    `att_check:${clientIp}:${targetKey}`,
    LIMIT_PER_IP_TARGET,
    RATE_WINDOW_MS
  );
  const perIp = checkRateLimit(
    `att_check_ip:${clientIp}`,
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

  // Locate single active student inside THIS library only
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
    if (portalToken) {
      // Check if this valid portal token simply belongs to a different library
      const { data: otherStudent } = await admin
        .from("students")
        .select("library_id")
        .eq("portal_token", portalToken)
        .eq("status", "active")
        .maybeSingle();
      if (otherStudent && otherStudent.library_id !== lib.id) {
        return NextResponse.json(
          { ok: false, error: "wrong_library" },
          { status: 403 }
        );
      }
    }
    return NextResponse.json(
      { ok: false, error: "student_not_found" },
      { status: 404 }
    );
  }

  const student = students[0];
  const dateISO = getISTDateISO();
  const now = new Date();
  const nowIso = now.toISOString();

  // Fetch block prefix and shift timing in parallel
  const [blockRes, shiftRes, todayRowsRes] = await Promise.all([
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
      .eq("attendance_date", dateISO)
      .order("check_in", { ascending: false })
      .limit(20),
  ]);

  const seatLabel = `${blockRes.data?.seat_prefix ?? ""}${student.seat_number}`;
  const todayRows = todayRowsRes.data ?? [];
  const openRow = todayRows.find((r) => !r.check_out);
  const lastClosedRow = todayRows
    .filter((r) => Boolean(r.check_out))
    .sort(
      (a, b) =>
        new Date(b.check_out as string).getTime() -
        new Date(a.check_out as string).getTime()
    )[0];

  // Soft shift-timing check (no GPS forced)
  const shiftFlag = evaluateShiftTimingFlag(
    shiftRes.data?.start_time,
    shiftRes.data?.end_time,
    now
  );

  let action: "check_in" | "check_out" = "check_in";
  let deduplicated = false;
  let sessionCheckIn = nowIso;
  let sessionCheckOut: string | null = null;
  let flagged = shiftFlag.flagged;
  let flagReason = shiftFlag.flagReason;

  if (openRow) {
    const elapsedMs = now.getTime() - new Date(openRow.check_in).getTime();
    if (elapsedMs >= 0 && elapsedMs < ATTEND_DEDUPE_WINDOW_MS) {
      // Accidental double-tap within 1 minute of check-in: ignore cleanly
      action = "check_in";
      deduplicated = true;
      sessionCheckIn = openRow.check_in;
      sessionCheckOut = null;
      flagged = Boolean(openRow.flagged);
      flagReason = openRow.flag_reason ?? null;
    } else {
      action = "check_out";
      sessionCheckIn = openRow.check_in;
      sessionCheckOut = nowIso;
      flagged = Boolean(openRow.flagged) || shiftFlag.flagged;
      flagReason = openRow.flag_reason || shiftFlag.flagReason;

      const { error: updErr } = await admin
        .from("attendance")
        .update({
          check_out: nowIso,
          flagged,
          flag_reason: flagReason,
        })
        .eq("id", openRow.id);
      if (updErr) {
        return NextResponse.json({ ok: false, error: "update_failed" }, { status: 500 });
      }
    }
  } else {
    const sinceLastCheckoutMs = lastClosedRow?.check_out
      ? now.getTime() - new Date(lastClosedRow.check_out).getTime()
      : Infinity;

    if (sinceLastCheckoutMs >= 0 && sinceLastCheckoutMs < ATTEND_DEDUPE_WINDOW_MS && lastClosedRow) {
      // Accidental double-tap within 1 minute of check-out: ignore cleanly
      action = "check_out";
      deduplicated = true;
      sessionCheckIn = lastClosedRow.check_in;
      sessionCheckOut = lastClosedRow.check_out;
      flagged = Boolean(lastClosedRow.flagged);
      flagReason = lastClosedRow.flag_reason ?? null;
    } else {
      // Multiple sessions per day allowed: start a fresh check-in
      const { error: insErr } = await admin.from("attendance").insert({
        library_id: lib.id,
        student_id: student.id,
        attendance_date: dateISO,
        check_in: nowIso,
        check_out: null,
        source: "qr",
        flagged,
        flag_reason: flagReason,
      });
      if (insErr) {
        return NextResponse.json({ ok: false, error: "insert_failed" }, { status: 500 });
      }
    }
  }

  // Recompute study stats for this single student only (last 180 records)
  const { data: recentRows } = await admin
    .from("attendance")
    .select("id, student_id, attendance_date, check_in, check_out, source, flagged, flag_reason")
    .eq("library_id", lib.id)
    .eq("student_id", student.id)
    .order("check_in", { ascending: false })
    .limit(180);

  const records: AttendanceRecord[] = (recentRows ?? []).map((r) => ({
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
    now,
    shiftTiming
  );

  const verifiedByToken = Boolean(portalToken);

  return NextResponse.json({
    ok: true,
    action,
    deduplicated,
    libraryName: lib.name,
    studentName: student.name,
    studentPhone: student.phone,
    seatLabel,
    checkIn: sessionCheckIn,
    checkOut: sessionCheckOut,
    todayMinutes: stats.todayMinutes,
    weekMinutes: stats.weekMinutes,
    streakDays: stats.streakDays,
    // Security: NEVER expose portal_token on phone-only lookup.
    // Only echo it back when caller already presented a valid portalToken.
    portalToken: verifiedByToken ? student.portal_token || null : null,
    flagged,
    flagReason,
  });
}
