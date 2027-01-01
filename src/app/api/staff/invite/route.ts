import { NextResponse } from "next/server";
import {
  getAuthenticatedContext,
  getSupabaseAdminClient,
} from "@/lib/supabase-admin";

function isAlreadyRegisteredError(message?: string, status?: number): boolean {
  if (status === 422) return true;
  const lower = (message || "").toLowerCase();
  return (
    lower.includes("already been registered") ||
    lower.includes("already exists") ||
    lower.includes("already registered") ||
    lower.includes("duplicate")
  );
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { libraryId?: string; staffId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const libraryId = body.libraryId?.trim();
  const staffId = body.staffId?.trim();
  if (!libraryId || !staffId) {
    return NextResponse.json(
      { error: "Missing libraryId or staffId" },
      { status: 400 }
    );
  }

  // Strictly verify caller is the library owner
  const [{ data: isOwner, error: roleErr }, { data: lib, error: libErr }] =
    await Promise.all([
      ctx.client.rpc("is_library_owner", { p_library_id: libraryId }),
      ctx.client
        .from("libraries")
        .select("id, name, owner_id")
        .eq("id", libraryId)
        .maybeSingle(),
    ]);

  if (
    roleErr ||
    libErr ||
    !lib ||
    isOwner !== true ||
    lib.owner_id !== ctx.user.id
  ) {
    return NextResponse.json(
      { error: "Only the library owner can send staff invites" },
      { status: 403 }
    );
  }

  // Read staff email & name strictly from DB (never trust caller-supplied email/libraryName)
  const { data: staffRow, error: staffErr } = await ctx.client
    .from("library_staff")
    .select("id, name, email, status")
    .eq("library_id", libraryId)
    .eq("id", staffId)
    .maybeSingle();

  if (staffErr || !staffRow) {
    return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  }

  if (staffRow.status === "disabled") {
    return NextResponse.json(
      { error: "Cannot send invite to disabled staff" },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "service_unavailable" },
      { status: 503 }
    );
  }

  const reqUrl = new URL(request.url);
  const origin =
    request.headers.get("origin")?.trim() ||
    `${reqUrl.protocol}//${reqUrl.host}`;

  const libraryName = String(lib.name || "Library").trim();
  const staffEmail = String(staffRow.email || "").trim().toLowerCase();
  const staffName = String(staffRow.name || "").trim();

  const redirectTo = `${origin}/login?invite=1&library=${encodeURIComponent(
    libraryName
  )}&email=${encodeURIComponent(staffEmail)}`;

  // 1. Try Supabase Auth invite email (creates user if new & sends Invite template via Brevo SMTP)
  const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(
    staffEmail,
    {
      redirectTo,
      data: {
        full_name: staffName,
        invited_library_name: libraryName,
        is_staff_invite: true,
      },
    }
  );

  if (!inviteErr) {
    return NextResponse.json({
      ok: true,
      method: "invite",
      email: staffEmail,
      libraryName,
    });
  }

  // 2. If user already exists (e.g. resend or existing SeatSetu account), send password-reset/login link
  if (isAlreadyRegisteredError(inviteErr.message, inviteErr.status)) {
    const { error: resetErr } = await ctx.client.auth.resetPasswordForEmail(
      staffEmail,
      { redirectTo }
    );
    if (!resetErr) {
      return NextResponse.json({
        ok: true,
        method: "reset",
        email: staffEmail,
        libraryName,
      });
    }
    return NextResponse.json(
      {
        ok: false,
        error: resetErr.message || "Could not send password setup email",
      },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error: inviteErr.message || "Could not send staff invite email",
    },
    { status: 500 }
  );
}
