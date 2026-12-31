import { NextResponse } from "next/server";
import {
  computeStaticAttendanceCode,
  generateAttendanceSecret,
} from "@/lib/attendance-server";
import {
  getAuthenticatedContext,
  getSupabaseAdminClient,
} from "@/lib/supabase-admin";

export async function GET(request: Request) {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const libraryId = url.searchParams.get("libraryId")?.trim();
  if (!libraryId) {
    return NextResponse.json({ error: "Missing libraryId" }, { status: 400 });
  }

  const { data: owned, error: ownErr } = await ctx.client
    .from("libraries")
    .select("id, join_code")
    .eq("id", libraryId)
    .maybeSingle();

  if (ownErr || !owned) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server configuration missing" },
      { status: 503 }
    );
  }

  const { data: libSecret, error: secErr } = await admin
    .from("libraries")
    .select("attendance_secret, join_code")
    .eq("id", libraryId)
    .maybeSingle();

  if (secErr || !libSecret?.attendance_secret) {
    return NextResponse.json(
      { error: "Attendance migration not applied yet" },
      { status: 409 }
    );
  }

  const code = computeStaticAttendanceCode(
    libraryId,
    libSecret.attendance_secret
  );

  return NextResponse.json({
    joinCode: libSecret.join_code || owned.join_code,
    code,
  });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { libraryId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const libraryId = body.libraryId?.trim();
  if (!libraryId) {
    return NextResponse.json({ error: "Missing libraryId" }, { status: 400 });
  }

  // Security: ONLY the library owner can reset the attendance QR code.
  // Active staff can SELECT libraries via RLS, so checking row visibility alone is NOT enough.
  const [{ data: isOwner, error: roleErr }, { data: owned, error: ownErr }] =
    await Promise.all([
      ctx.client.rpc("is_library_owner", { p_library_id: libraryId }),
      ctx.client
        .from("libraries")
        .select("id, join_code, owner_id")
        .eq("id", libraryId)
        .maybeSingle(),
    ]);

  if (
    roleErr ||
    ownErr ||
    !owned ||
    isOwner !== true ||
    owned.owner_id !== ctx.user.id
  ) {
    return NextResponse.json(
      { error: "Only the library owner can reset the attendance QR code" },
      { status: 403 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server configuration missing" },
      { status: 503 }
    );
  }

  const newSecret = generateAttendanceSecret();
  const { error: updErr } = await admin
    .from("libraries")
    .update({ attendance_secret: newSecret })
    .eq("id", libraryId);

  if (updErr) {
    return NextResponse.json(
      { error: "Could not regenerate attendance code" },
      { status: 500 }
    );
  }

  const code = computeStaticAttendanceCode(libraryId, newSecret);
  return NextResponse.json({
    joinCode: owned.join_code,
    code,
  });
}
