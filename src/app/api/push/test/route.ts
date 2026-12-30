import { NextResponse } from "next/server";
import { configureWebPush, sendPushToSubscriptions } from "@/lib/push-server";
import { getAuthenticatedContext } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!configureWebPush()) {
    return NextResponse.json(
      { error: "Push notifications are not configured on server" },
      { status: 503 }
    );
  }

  const { data: subs, error } = await ctx.client
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("owner_id", ctx.user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!subs || subs.length === 0) {
    return NextResponse.json(
      { error: "No subscribed devices found" },
      { status: 404 }
    );
  }

  const result = await sendPushToSubscriptions(ctx.client, subs, {
    title: "SeatSetu — Test Notification",
    body: "Reminders are active! You will get join requests, fee digests & trial alerts here.",
    url: "/app",
    tag: "seatsetu-test",
  });

  return NextResponse.json({ ok: true, ...result });
}
