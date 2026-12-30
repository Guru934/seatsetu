import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/supabase-admin";

interface SubscribeBody {
  libraryId?: string;
  subscription?: {
    endpoint?: string;
    keys?: {
      p256dh?: string;
      auth?: string;
    };
  };
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: SubscribeBody;
  try {
    body = (await request.json()) as SubscribeBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const endpoint = body.subscription?.endpoint?.trim();
  const p256dh = body.subscription?.keys?.p256dh?.trim();
  const auth = body.subscription?.keys?.auth?.trim();
  const libraryId = body.libraryId?.trim();

  if (!libraryId || !endpoint || !p256dh || !auth) {
    return NextResponse.json(
      { error: "Missing subscription fields" },
      { status: 400 }
    );
  }

  try {
    const parsedUrl = new URL(endpoint);
    if (parsedUrl.protocol !== "https:") {
      return NextResponse.json(
        { error: "Invalid subscription endpoint" },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid subscription endpoint" },
      { status: 400 }
    );
  }

  const userAgent = (request.headers.get("user-agent") || "").slice(0, 300);

  const { error } = await ctx.client.from("push_subscriptions").upsert(
    {
      library_id: libraryId,
      owner_id: ctx.user.id,
      endpoint,
      p256dh,
      auth,
      user_agent: userAgent || null,
    },
    { onConflict: "endpoint" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { endpoint?: string };
  try {
    body = (await request.json()) as { endpoint?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const endpoint = body.endpoint?.trim();
  if (!endpoint) {
    return NextResponse.json({ error: "Missing endpoint" }, { status: 400 });
  }

  const { error } = await ctx.client
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint)
    .eq("owner_id", ctx.user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
