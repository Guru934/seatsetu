import { NextResponse } from "next/server";
import { configureWebPush, sendPushToSubscriptions } from "@/lib/push-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { SHIFT_LABELS, Shift } from "@/lib/types";

interface JoinNotifyBody {
  joinCode?: string;
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const LIMIT_PER_IP_LIBRARY = 5;
const LIMIT_PER_IP = 15;

export async function POST(request: Request) {
  let body: JoinNotifyBody;
  try {
    body = (await request.json()) as JoinNotifyBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const joinCode = (body.joinCode || "").trim().toLowerCase();
  if (!joinCode || joinCode.length > 80) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const clientIp = getClientIp(request);
  const perLib = checkRateLimit(
    `join_notify:${clientIp}:${joinCode}`,
    LIMIT_PER_IP_LIBRARY,
    RATE_WINDOW_MS
  );
  const perIp = checkRateLimit(
    `join_notify_ip:${clientIp}`,
    LIMIT_PER_IP,
    RATE_WINDOW_MS
  );
  if (!perLib.allowed || !perIp.allowed) {
    const retryAfter = Math.max(
      perLib.retryAfterSeconds,
      perIp.retryAfterSeconds
    );
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  // Silently succeed if server push keys or service role key are not yet configured
  const admin = getSupabaseAdminClient();
  if (!admin || !configureWebPush()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const { data: library } = await admin
    .from("libraries")
    .select("id")
    .eq("join_code", joinCode)
    .maybeSingle();

  if (!library?.id) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  // Security: read name & shift strictly from the DB row — NEVER trust caller-supplied text.
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: recentReq } = await admin
    .from("join_requests")
    .select("id, name, preferred_shift_id")
    .eq("library_id", library.id)
    .eq("status", "pending")
    .gte("created_at", tenMinutesAgo)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!recentReq) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const dbName = String(recentReq.name || "").trim().slice(0, 60);
  if (dbName.length < 1) {
    return NextResponse.json({ ok: true, skipped: true });
  }
  const rawShift = String(recentReq.preferred_shift_id || "") as Shift;
  const shiftLabel = rawShift in SHIFT_LABELS ? SHIFT_LABELS[rawShift] : "Shift";

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("library_id", library.id);

  if (!subs || subs.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  // Privacy: never include student mobile number in push payload
  const result = await sendPushToSubscriptions(admin, subs, {
    title: "New Join Request",
    body: `${dbName} · ${shiftLabel} shift. Tap to review & assign seat.`,
    url: "/app?tab=requests",
    tag: `seatsetu-join-${library.id}`,
  });

  return NextResponse.json({ ok: true, ...result });
}
