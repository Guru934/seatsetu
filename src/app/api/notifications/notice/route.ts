import { NextResponse } from "next/server";
import { configureWebPush, sendPushToSubscriptions } from "@/lib/push-server";
import {
  getAuthenticatedContext,
  getSupabaseAdminClient,
} from "@/lib/supabase-admin";

/**
 * POST /api/notifications/notice
 * Security: Authenticated library owner sends the library's CURRENT saved
 * notice_text (read directly from DB, never trusting request text) to all
 * students who opted into notice push notifications for that library.
 */
export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { libraryId?: string };
  try {
    body = (await request.json()) as { libraryId?: string };
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const libraryId = body.libraryId?.trim();
  if (!libraryId) {
    return NextResponse.json({ error: "missing_library_id" }, { status: 400 });
  }

  const { data: isOwner, error: ownerErr } = await ctx.client.rpc(
    "is_library_owner",
    { p_library_id: libraryId }
  );
  if (ownerErr || !isOwner) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (!configureWebPush()) {
    return NextResponse.json({ ok: true, sent: 0, skipped: "vapid_not_configured" });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }

  const { data: lib, error: libErr } = await admin
    .from("libraries")
    .select("id, name, notice_text")
    .eq("id", libraryId)
    .eq("owner_id", ctx.user.id)
    .maybeSingle();

  if (libErr) {
    if (libErr.message?.toLowerCase().includes("column")) {
      return NextResponse.json({ ok: true, sent: 0, skipped: "migration_pending" });
    }
    return NextResponse.json({ error: "library_lookup_failed" }, { status: 500 });
  }

  const rawNotice = typeof lib?.notice_text === "string" ? lib.notice_text.trim() : "";
  if (!lib || !rawNotice) {
    return NextResponse.json({ ok: true, sent: 0, skipped: "empty_notice" });
  }

  const shortNotice =
    rawNotice.length > 120 ? `${rawNotice.slice(0, 117).trimEnd()}...` : rawNotice;

  const { data: subs, error: subsErr } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth, student_id")
    .eq("library_id", libraryId)
    .not("student_id", "is", null);

  if (subsErr) {
    if (subsErr.message?.toLowerCase().includes("column")) {
      return NextResponse.json({ ok: true, sent: 0, skipped: "migration_pending" });
    }
    return NextResponse.json({ error: "subs_lookup_failed" }, { status: 500 });
  }

  if (!subs || subs.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  const studentIds = Array.from(
    new Set(subs.map((s) => s.student_id).filter((id): id is string => Boolean(id)))
  );
  const { data: students } = await admin
    .from("students")
    .select("id, portal_token, status")
    .eq("library_id", libraryId)
    .in("id", studentIds);

  const tokenByStudentId = new Map<string, string>();
  for (const st of students ?? []) {
    if (st.status === "active" && st.portal_token) {
      tokenByStudentId.set(st.id, st.portal_token);
    }
  }

  let totalSent = 0;
  let totalFailed = 0;
  let totalRemoved = 0;

  await Promise.all(
    subs.map(async (sub) => {
      if (!sub.student_id) return;
      const portalToken = tokenByStudentId.get(sub.student_id);
      if (!portalToken) return;

      const result = await sendPushToSubscriptions(
        admin,
        [
          {
            id: sub.id,
            endpoint: sub.endpoint,
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        ],
        {
          title: `${lib.name} — Naya Notice`,
          body: shortNotice,
          url: `/me/${encodeURIComponent(portalToken)}`,
          tag: `seatsetu-notice-${libraryId}`,
        }
      );
      totalSent += result.sent;
      totalFailed += result.failed;
      totalRemoved += result.removed;
    })
  );

  return NextResponse.json({
    ok: true,
    sent: totalSent,
    failed: totalFailed,
    removed: totalRemoved,
  });
}
