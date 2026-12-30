import { NextResponse } from "next/server";
import { clampDailyGoalMinutes } from "@/lib/goals";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * PATCH /api/portal/[token]/goal
 * Security: STRICTLY allows a student holding a valid active portal_token to
 * update ONLY their own exam_name, exam_date, and daily_goal_minutes.
 * No other student fields can ever be modified through this endpoint.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token?.trim();

  if (!cleanToken || cleanToken.length < 10) {
    return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  }

  let body: {
    examName?: unknown;
    examDate?: unknown;
    dailyGoalMinutes?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "service_unavailable" },
      { status: 503 }
    );
  }

  // Strictly lookup single active student by unique portal_token
  const { data: student, error: stuErr } = await admin
    .from("students")
    .select("id, library_id, status")
    .eq("portal_token", cleanToken)
    .maybeSingle();

  if (stuErr || !student || student.status !== "active") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // Allowlist ONLY these 3 fields
  const examNameRaw =
    typeof body.examName === "string" ? body.examName.trim().slice(0, 80) : "";
  const examDateRaw =
    typeof body.examDate === "string" ? body.examDate.trim() : "";
  if (examDateRaw && !ISO_DATE_RE.test(examDateRaw)) {
    return NextResponse.json({ error: "invalid_exam_date" }, { status: 400 });
  }

  let dailyGoalMinutes: number | null = null;
  if (body.dailyGoalMinutes !== null && body.dailyGoalMinutes !== undefined && body.dailyGoalMinutes !== "") {
    const parsed = clampDailyGoalMinutes(Number(body.dailyGoalMinutes));
    if (parsed === null) {
      return NextResponse.json({ error: "invalid_daily_goal" }, { status: 400 });
    }
    dailyGoalMinutes = parsed;
  }

  const updatePayload = {
    exam_name: examNameRaw || null,
    exam_date: examDateRaw || null,
    daily_goal_minutes: dailyGoalMinutes,
  };

  const { error: updErr } = await admin
    .from("students")
    .update(updatePayload)
    .eq("id", student.id)
    .eq("library_id", student.library_id)
    .eq("portal_token", cleanToken);

  if (updErr) {
    if (updErr.message?.toLowerCase().includes("column")) {
      return NextResponse.json(
        { error: "migration_pending" },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "update_failed" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    examName: updatePayload.exam_name ?? undefined,
    examDate: updatePayload.exam_date ?? undefined,
    dailyGoalMinutes: updatePayload.daily_goal_minutes ?? undefined,
  });
}
