import { NextResponse } from "next/server";
import { configureWebPush, sendPushToSubscriptions } from "@/lib/push-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { SHIFT_LABELS, Shift } from "@/lib/types";

interface JoinNotifyBody {
  joinCode?: string;
  name?: string;
  shift?: Shift;
}

export async function POST(request: Request) {
  let body: JoinNotifyBody;
  try {
    body = (await request.json()) as JoinNotifyBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const joinCode = (body.joinCode || "").trim().toLowerCase();
  const safeName = (body.name || "").trim().slice(0, 60);
  const shiftLabel =
    body.shift && body.shift in SHIFT_LABELS
      ? SHIFT_LABELS[body.shift]
      : "Morning";

  if (!joinCode || safeName.length < 2) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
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

  // Confirm there is genuinely a recent pending request (prevents spam abuse)
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: recentReq } = await admin
    .from("join_requests")
    .select("id")
    .eq("library_id", library.id)
    .eq("status", "pending")
    .gte("created_at", tenMinutesAgo)
    .limit(1);

  if (!recentReq || recentReq.length === 0) {
    return NextResponse.json({ ok: true, skipped: true });
  }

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
    body: `${safeName} · ${shiftLabel} shift. Tap to review & assign seat.`,
    url: "/app?tab=requests",
    tag: `seatsetu-join-${library.id}`,
  });

  return NextResponse.json({ ok: true, ...result });
}
