import { NextResponse } from "next/server";
import { verifyStaticAttendanceCode } from "@/lib/attendance-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const joinCode = url.searchParams.get("code")?.trim();
  const staticCode = url.searchParams.get("c")?.trim();

  if (!joinCode || !staticCode) {
    return NextResponse.json(
      { valid: false, error: "invalid_qr" },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { valid: false, error: "service_unavailable" },
      { status: 503 }
    );
  }

  const { data: lib, error } = await admin
    .from("libraries")
    .select("id, name, area, city, attendance_secret")
    .ilike("join_code", joinCode)
    .maybeSingle();

  if (error || !lib || !lib.attendance_secret) {
    return NextResponse.json(
      { valid: false, error: "library_not_found" },
      { status: 404 }
    );
  }

  const valid = verifyStaticAttendanceCode(
    lib.id,
    lib.attendance_secret,
    staticCode
  );

  if (!valid) {
    return NextResponse.json(
      { valid: false, error: "code_replaced" },
      { status: 403 }
    );
  }

  return NextResponse.json({
    valid: true,
    libraryName: lib.name,
    area: lib.area,
    city: lib.city || "Patna",
  });
}
