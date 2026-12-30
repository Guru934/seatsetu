import { NextResponse } from "next/server";
import { formatINR } from "@/lib/date";
import {
  CLAIM_EXPIRY_MS,
  getClaimExpiryISO,
  isClaimExpired,
  isValidUtr,
  normalizeUtr,
} from "@/lib/payments";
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
  const rawUtr = (body.utrRef || "").trim();
  const normalizedUtr = normalizeUtr(rawUtr);
  const note = (body.note || "").trim().slice(0, 200) || null;

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "invalid_amount" }, { status: 400 });
  }

  // UTR / Reference number is mandatory
  if (!rawUtr) {
    return NextResponse.json({ error: "utr_required" }, { status: 400 });
  }
  if (!isValidUtr(rawUtr)) {
    return NextResponse.json({ error: "invalid_utr" }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "service_unavailable" },
      { status: 503 }
    );
  }

  // Strictly lookup single active student by unique portal_token
  let student: {
    id: string;
    library_id: string;
    name: string;
    monthly_fee: number;
    status: string;
    claims_disabled?: boolean;
  } | null = null;

  const { data: fullStudent, error: stuErr } = await admin
    .from("students")
    .select("id, library_id, name, monthly_fee, status, claims_disabled")
    .eq("portal_token", cleanToken)
    .maybeSingle();

  if (stuErr && stuErr.message?.toLowerCase().includes("column")) {
    // Graceful fallback if migration 0013 hasn't been applied yet
    const { data: fallbackStudent, error: fbErr } = await admin
      .from("students")
      .select("id, library_id, name, monthly_fee, status")
      .eq("portal_token", cleanToken)
      .maybeSingle();
    if (fbErr || !fallbackStudent) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    student = { ...fallbackStudent, claims_disabled: false };
  } else if (stuErr || !fullStudent) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  } else {
    student = fullStudent;
  }

  if (!student || student.status !== "active") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (student.claims_disabled) {
    return NextResponse.json({ error: "claims_disabled" }, { status: 403 });
  }

  const maxReasonableAmount = Math.max(
    50000,
    (Number(student.monthly_fee) || 0) * 12
  );
  if (amount > maxReasonableAmount) {
    return NextResponse.json({ error: "invalid_amount" }, { status: 400 });
  }

  // Check duplicate UTR across pending/approved claims and recorded payments in this library
  const [existingClaimsRes, existingPayRes] = await Promise.all([
    admin
      .from("payment_claims")
      .select("id, student_id, amount, utr_ref, note, status, created_at, expires_at")
      .eq("library_id", student.library_id)
      .in("status", ["pending", "approved"]),
    admin
      .from("payments")
      .select("id, utr_ref")
      .eq("library_id", student.library_id)
      .not("utr_ref", "is", null),
  ]);

  const activeClaims = (existingClaimsRes.data ?? []).filter((c) => {
    const expired = isClaimExpired({
      status: c.status === "approved" ? "approved" : "pending",
      createdAt: c.created_at,
      expiresAt: (c as { expires_at?: string | null }).expires_at ?? undefined,
    });
    return !expired;
  });

  // Check if this student already has a non-expired pending claim
  const myPending = activeClaims.find(
    (c) => c.student_id === student!.id && c.status === "pending"
  );
  if (myPending) {
    return NextResponse.json(
      {
        error: "duplicate_pending",
        claim: {
          id: myPending.id,
          amount: Number(myPending.amount) || 0,
          utrRef: myPending.utr_ref ?? undefined,
          note: myPending.note ?? undefined,
          status: myPending.status,
          createdAt: myPending.created_at,
          expiresAt: getClaimExpiryISO({
            createdAt: myPending.created_at,
            expiresAt:
              (myPending as { expires_at?: string | null }).expires_at ??
              undefined,
          }),
        },
      },
      { status: 409 }
    );
  }

  // Check duplicate UTR across active/approved claims
  const dupClaim = activeClaims.find(
    (c) => normalizeUtr(c.utr_ref) === normalizedUtr
  );
  if (dupClaim) {
    return NextResponse.json({ error: "duplicate_utr" }, { status: 409 });
  }

  // Check duplicate UTR across recorded payments
  const dupPayment = (existingPayRes.data ?? []).find(
    (p) => normalizeUtr(p.utr_ref) === normalizedUtr
  );
  if (dupPayment) {
    return NextResponse.json({ error: "duplicate_utr" }, { status: 409 });
  }

  const expiresAt = new Date(Date.now() + CLAIM_EXPIRY_MS).toISOString();
  let inserted: {
    id: string;
    amount: number;
    utr_ref: string | null;
    note: string | null;
    status: string;
    created_at: string;
    expires_at?: string | null;
  } | null = null;

  const { data: insFull, error: insertErr } = await admin
    .from("payment_claims")
    .insert({
      library_id: student.library_id,
      student_id: student.id,
      amount,
      utr_ref: normalizedUtr,
      note,
      status: "pending",
      expires_at: expiresAt,
    })
    .select("id, amount, utr_ref, note, status, created_at, expires_at")
    .single();

  if (insertErr && insertErr.message?.toLowerCase().includes("column")) {
    // Graceful fallback if migration 0013 hasn't been applied yet
    const { data: insFallback, error: fbInsertErr } = await admin
      .from("payment_claims")
      .insert({
        library_id: student.library_id,
        student_id: student.id,
        amount,
        utr_ref: normalizedUtr,
        note,
        status: "pending",
      })
      .select("id, amount, utr_ref, note, status, created_at")
      .single();
    if (fbInsertErr) {
      if (fbInsertErr.code === "23505") {
        return NextResponse.json(
          { error: "duplicate_pending" },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: "insert_failed" }, { status: 500 });
    }
    inserted = insFallback;
  } else if (insertErr) {
    if (insertErr.code === "23505") {
      const msg = insertErr.message?.toLowerCase() ?? "";
      return NextResponse.json(
        { error: msg.includes("utr") ? "duplicate_utr" : "duplicate_pending" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "insert_failed" }, { status: 500 });
  } else {
    inserted = insFull;
  }

  if (!inserted) {
    return NextResponse.json({ error: "insert_failed" }, { status: 500 });
  }

  // Send Web Push notification to owner (no student phone number in payload)
  if (configureWebPush()) {
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("library_id", student.library_id);

    if (subs && subs.length > 0) {
      await sendPushToSubscriptions(admin, subs, {
        title: "Payment Claim to Verify",
        body: `${student.name} claimed ${formatINR(amount)} · UTR ${normalizedUtr}. Match in UPI app before approving.`,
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
        expiresAt: getClaimExpiryISO({
          createdAt: inserted.created_at,
          expiresAt: inserted.expires_at ?? expiresAt,
        }),
      },
    },
    { status: 201 }
  );
}
