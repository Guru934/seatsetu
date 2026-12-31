import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildReviewStorageScope } from "@/lib/review-prompt";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

const WINDOW_MS = 10 * 60 * 1000;

/**
 * POST /api/portal/[token]/review
 * Security: STRICTLY allows a student holding a valid active portal_token to
 * mark ONLY their own review_done_at timestamp once (idempotent).
 * Accepts no body fields so no arbitrary columns can ever be modified.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token?.trim();

  if (!cleanToken || cleanToken.length < 10) {
    return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  }

  const ip = getClientIp(request);
  const scope = buildReviewStorageScope(cleanToken);
  const perToken = checkRateLimit(`portal-review:${ip}:${scope}`, 10, WINDOW_MS);
  const perIp = checkRateLimit(`portal-review-ip:${ip}`, 30, WINDOW_MS);
  if (!perToken.allowed || !perIp.allowed) {
    const retryAfter = Math.max(
      perToken.retryAfterSeconds,
      perIp.retryAfterSeconds
    );
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "service_unavailable" },
      { status: 503 }
    );
  }

  const { data: student, error: stuErr } = await admin
    .from("students")
    .select("id, library_id, status, review_done_at")
    .eq("portal_token", cleanToken)
    .maybeSingle();

  if (stuErr) {
    if (stuErr.message?.toLowerCase().includes("column")) {
      return NextResponse.json(
        { error: "migration_pending" },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "lookup_failed" }, { status: 500 });
  }

  if (!student || student.status !== "active") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (student.review_done_at) {
    return NextResponse.json({
      ok: true,
      reviewDoneAt: student.review_done_at,
    });
  }

  const nowIso = new Date().toISOString();
  const { error: updErr } = await admin
    .from("students")
    .update({ review_done_at: nowIso })
    .eq("id", student.id)
    .eq("library_id", student.library_id)
    .eq("portal_token", cleanToken)
    .is("review_done_at", null);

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
    reviewDoneAt: nowIso,
  });
}
