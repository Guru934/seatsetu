import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildReviewStorageScope } from "@/lib/review-prompt";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

const WINDOW_MS = 10 * 60 * 1000;

interface StudentPushBody {
  endpoint?: string;
  subscription?: {
    endpoint?: string;
    keys?: {
      p256dh?: string;
      auth?: string;
    };
  };
}

function isValidHttpsUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

async function resolveActiveStudent(token: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return { error: "service_unavailable" as const, status: 503 };

  const { data: student, error } = await admin
    .from("students")
    .select("id, library_id, status")
    .eq("portal_token", token)
    .maybeSingle();

  if (error || !student || student.status !== "active") {
    return { error: "not_found" as const, status: 404 };
  }

  return { admin, student };
}

/**
 * POST /api/portal/[token]/push
 * Saves/updates a student's Web Push subscription for notice board alerts.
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
  const perToken = checkRateLimit(`portal-push:${ip}:${scope}`, 10, WINDOW_MS);
  const perIp = checkRateLimit(`portal-push-ip:${ip}`, 30, WINDOW_MS);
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

  let body: StudentPushBody;
  try {
    body = (await request.json()) as StudentPushBody;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const endpoint = body.subscription?.endpoint?.trim();
  const p256dh = body.subscription?.keys?.p256dh?.trim();
  const auth = body.subscription?.keys?.auth?.trim();

  if (!endpoint || !p256dh || !auth || !isValidHttpsUrl(endpoint)) {
    return NextResponse.json(
      { error: "invalid_subscription" },
      { status: 400 }
    );
  }

  const resolved = await resolveActiveStudent(cleanToken);
  if ("error" in resolved) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status }
    );
  }

  const userAgent = (request.headers.get("user-agent") || "").slice(0, 300);
  const { error: upsertErr } = await resolved.admin
    .from("push_subscriptions")
    .upsert(
      {
        library_id: resolved.student.library_id,
        owner_id: null,
        student_id: resolved.student.id,
        endpoint,
        p256dh,
        auth,
        user_agent: userAgent || null,
      },
      { onConflict: "endpoint" }
    );

  if (upsertErr) {
    const msg = upsertErr.message?.toLowerCase() || "";
    if (msg.includes("column") || msg.includes("null value")) {
      return NextResponse.json(
        { error: "migration_pending" },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

/**
 * DELETE /api/portal/[token]/push
 * Removes a student's Web Push subscription on opt-out.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token?.trim();

  if (!cleanToken || cleanToken.length < 10) {
    return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  }

  let body: StudentPushBody;
  try {
    body = (await request.json()) as StudentPushBody;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const endpoint = body.endpoint?.trim();
  if (!endpoint) {
    return NextResponse.json({ error: "missing_endpoint" }, { status: 400 });
  }

  const resolved = await resolveActiveStudent(cleanToken);
  if ("error" in resolved) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status }
    );
  }

  const { error: delErr } = await resolved.admin
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint)
    .eq("student_id", resolved.student.id);

  if (delErr) {
    if (delErr.message?.toLowerCase().includes("column")) {
      return NextResponse.json(
        { error: "migration_pending" },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "delete_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
