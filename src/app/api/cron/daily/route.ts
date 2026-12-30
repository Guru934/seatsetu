import crypto from "crypto";
import { NextResponse } from "next/server";
import { daysUntil, formatINR } from "@/lib/date";
import { configureWebPush, sendPushToSubscriptions, StoredPushSubscription } from "@/lib/push-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  if (authHeader.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(authHeader),
      Buffer.from(expected)
    );
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin || !configureWebPush()) {
    return NextResponse.json(
      { ok: true, skipped: true, reason: "Missing server push or Supabase service key" },
      { status: 200 }
    );
  }

  const now = new Date();
  const MS_PER_DAY = 1000 * 60 * 60 * 24;

  // Load all push subscriptions grouped by library
  const { data: allSubs, error: subsErr } = await admin
    .from("push_subscriptions")
    .select("id, library_id, endpoint, p256dh, auth");

  if (subsErr) {
    return NextResponse.json({ error: subsErr.message }, { status: 500 });
  }

  const subsByLibrary = new Map<string, StoredPushSubscription[]>();
  for (const row of allSubs ?? []) {
    const list = subsByLibrary.get(row.library_id) ?? [];
    list.push({
      id: row.id,
      endpoint: row.endpoint,
      p256dh: row.p256dh,
      auth: row.auth,
    });
    subsByLibrary.set(row.library_id, list);
  }

  const libraryIds = Array.from(subsByLibrary.keys());
  if (libraryIds.length === 0) {
    return NextResponse.json({ ok: true, librariesProcessed: 0, sent: 0, removed: 0 });
  }

  let totalSent = 0;
  let totalFailed = 0;
  let totalRemoved = 0;
  let feeDigestsSent = 0;
  let trialRemindersSent = 0;

  // 1. Daily fees digest (overdue, due today/tomorrow, total pending amount — NO phone numbers)
  const { data: students } = await admin
    .from("students")
    .select("library_id, fee_due_date, monthly_fee")
    .in("library_id", libraryIds)
    .eq("status", "active");

  const statsByLibrary = new Map<
    string,
    { overdueCount: number; dueSoonCount: number; pendingAmount: number }
  >();

  for (const st of students ?? []) {
    if (!st.fee_due_date) continue;
    const diff = daysUntil(st.fee_due_date);
    if (diff <= 1) {
      const curr = statsByLibrary.get(st.library_id) ?? {
        overdueCount: 0,
        dueSoonCount: 0,
        pendingAmount: 0,
      };
      if (diff < 0) curr.overdueCount += 1;
      else curr.dueSoonCount += 1;
      curr.pendingAmount += Number(st.monthly_fee) || 0;
      statsByLibrary.set(st.library_id, curr);
    }
  }

  for (const [libId, stats] of statsByLibrary.entries()) {
    const subs = subsByLibrary.get(libId);
    if (!subs || subs.length === 0) continue;
    const totalDue = stats.overdueCount + stats.dueSoonCount;
    if (totalDue === 0) continue;

    const parts: string[] = [];
    if (stats.overdueCount > 0) parts.push(`${stats.overdueCount} overdue`);
    if (stats.dueSoonCount > 0) parts.push(`${stats.dueSoonCount} due today/tomorrow`);

    const res = await sendPushToSubscriptions(admin, subs, {
      title: "Morning Fee Digest",
      body: `${parts.join(", ")} · Total pending ${formatINR(stats.pendingAmount)}`,
      url: "/app?tab=fees",
      tag: `seatsetu-fees-${libId}`,
    });
    totalSent += res.sent;
    totalFailed += res.failed;
    totalRemoved += res.removed;
    if (res.sent > 0) feeDigestsSent += 1;
  }

  // 2. Trial ending reminders (3 days left & 1 day left)
  const { data: subscriptions } = await admin
    .from("subscriptions")
    .select(
      "library_id, plan, trial_ends_at, trial_reminder_3d_sent_at, trial_reminder_1d_sent_at"
    )
    .in("library_id", libraryIds)
    .eq("plan", "trial");

  for (const sub of subscriptions ?? []) {
    if (!sub.trial_ends_at) continue;
    const diffMs = new Date(sub.trial_ends_at).getTime() - now.getTime();
    if (diffMs <= 0) continue;
    const daysLeft = Math.ceil(diffMs / MS_PER_DAY);
    const subs = subsByLibrary.get(sub.library_id);
    if (!subs || subs.length === 0) continue;

    if (daysLeft <= 1 && !sub.trial_reminder_1d_sent_at) {
      const res = await sendPushToSubscriptions(admin, subs, {
        title: "SeatSetu Trial Ending Tomorrow",
        body: "1 day left in your free trial. Choose a plan to keep your library active.",
        url: "/app",
        tag: `seatsetu-trial-${sub.library_id}`,
      });
      totalSent += res.sent;
      totalFailed += res.failed;
      totalRemoved += res.removed;
      if (res.sent > 0) {
        trialRemindersSent += 1;
        await admin
          .from("subscriptions")
          .update({ trial_reminder_1d_sent_at: now.toISOString() })
          .eq("library_id", sub.library_id);
      }
    } else if (daysLeft <= 3 && daysLeft > 1 && !sub.trial_reminder_3d_sent_at) {
      const res = await sendPushToSubscriptions(admin, subs, {
        title: `SeatSetu Trial: ${daysLeft} Days Left`,
        body: "Your free trial ends soon. Upgrade anytime — remaining days carry over.",
        url: "/app",
        tag: `seatsetu-trial-${sub.library_id}`,
      });
      totalSent += res.sent;
      totalFailed += res.failed;
      totalRemoved += res.removed;
      if (res.sent > 0) {
        trialRemindersSent += 1;
        await admin
          .from("subscriptions")
          .update({ trial_reminder_3d_sent_at: now.toISOString() })
          .eq("library_id", sub.library_id);
      }
    }
  }

  return NextResponse.json({
    ok: true,
    librariesProcessed: libraryIds.length,
    feeDigestsSent,
    trialRemindersSent,
    sent: totalSent,
    failed: totalFailed,
    removed: totalRemoved,
  });
}
