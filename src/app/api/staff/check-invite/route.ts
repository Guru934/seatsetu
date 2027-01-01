import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const LIMIT_PER_IP = 30;

/**
 * Lightweight endpoint for the Sign Up form to check if an email has a pending
 * staff invite so the user is not forced to enter a library name.
 * Privacy: returns only { invited: boolean } (never leaks library details).
 */
export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const limit = checkRateLimit(
    `staff_check_invite:${clientIp}`,
    LIMIT_PER_IP,
    RATE_WINDOW_MS
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { invited: false, error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body: { email?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ invited: false });
  }

  const cleanEmail = (body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return NextResponse.json({ invited: false });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ invited: false });
  }

  const { data, error } = await admin
    .from("library_staff")
    .select("id")
    .eq("status", "invited")
    .ilike("email", cleanEmail)
    .limit(1);

  if (error || !data || data.length === 0) {
    return NextResponse.json({ invited: false });
  }

  return NextResponse.json({ invited: true });
}
