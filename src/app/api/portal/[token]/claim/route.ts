import { NextResponse } from "next/server";
import { formatINR } from "@/lib/date";
import { configureWebPush, sendPushToSubscriptions } from "@/lib/push-server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

interface ClaimBody {
  amount?: number;
  utrRef?: string;
  note?: string;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token?.trim();
  if (!cleanToken || cleanToken.length < 10) {
    return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  }

  let body: ClaimBody;
  try {
    body = (await request.json()) as ClaimBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const amount = Math.round(Number(body.amount));
  const utrRef = (body.utrRef || "").trim().slice(0, 64) || null;
  const note = (body.note || "").trim().slice(0, 200) || null;

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "invalid_amount" }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "service_unavailable" },
      { status: 503 }
    );
  }

  // Strictly lookup single active student by unique portal_token
  const { data: student, error: stuErr } = await admin
    .from("students")
    .select("id, library_id, name, monthly_fee, status")
    .eq("portal_token", cleanToken)
    .maybeSingle();

  if (stuErr || !student || student.status !== "active") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const maxReasonableAmount = Math.max(50000, (Number(student.monthly_fee) || 0) * 12);
  if (amount > maxReasonableAmount) {
    return NextResponse.json({ error: "invalid_amount" }, { status: 400 });
  }

  // Prevent duplicate pending claim for this student
  const { data: existingPending } = await admin
    .from("payment_claims")
    .select("id, amount, utr_ref, note, status, created_at")
    .eq("library_id", student.library_id)
    .eq("student_id", student.id)
    .eq("status", "pending")
    .maybeSingle();

  if (existingPending) {
    return NextResponse.json(
      {
        error: "duplicate_pending",
        claim: {
          id: existingPending.id,
          amount: Number(existingPending.amount) || 0,
          utrRef: existingPending.utr_ref ?? undefined,
          note: existingPending.note ?? undefined,
          status: existingPending.status,
          createdAt: existingPending.created_at,
        },
      },
      { status: 409 }
    );
  }

  const { data: inserted, error: insertErr } = await admin
    .from("payment_claims")
    .insert({
      library_id: student.library_id,
      student_id: student.id,
      amount,
      utr_ref: utrRef,
      note,
      status: "pending",
    })
    .select("id, amount, utr_ref, note, status, created_at")
    .single();

  if (insertErr) {
    // Handle race condition hitting partial unique index
    if (insertErr.code === "23505") {
      return NextResponse.json({ error: "duplicate_pending" }, { status: 409 });
    }
    return NextResponse.json({ error: "insert_failed" }, { status: 500 });
  }

  // Send Web Push notification to owner (no student phone number in payload)
  if (configureWebPush()) {
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("library_id", student.library_id);

    if (subs && subs.length > 0) {
      const utrPart = utrRef ? ` · UTR ${utrRef}` : "";
      await sendPushToSubscriptions(admin, subs, {
        title: "Payment Claim to Verify",
        body: `${student.name} claimed ${formatINR(amount)}${utrPart}. Tap to verify & approve.`,
        url: "/app?tab=fees",
        tag: `seatsetu-claim-${student.library_id}`,
      });
    }
  }

  return NextResponse.json(
    {
      ok: true,
      claim: {
        id: inserted.id,
        amount: Number(inserted.amount) || 0,
        utrRef: inserted.utr_ref ?? undefined,
        note: inserted.note ?? undefined,
        status: inserted.status,
        createdAt: inserted.created_at,
      },
    },
    { status: 201 }
  );
}
