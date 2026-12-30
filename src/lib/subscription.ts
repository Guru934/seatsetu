import { SubscriptionInfo, SubscriptionStatus } from "./types";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export interface SubscriptionSummary {
  status: SubscriptionStatus;
  daysRemaining: number;
  expiryDate: string | null; // ISO string
  formattedExpiry: string | null;
  isExpiringSoon: boolean; // trial with <= 3 days left
}

/**
 * Pure helper to derive subscription status, days left, and expiry date
 * from a SubscriptionInfo row.
 */
export function getSubscriptionSummary(
  sub: SubscriptionInfo | null | undefined,
  now: Date = new Date()
): SubscriptionSummary {
  if (!sub) {
    return {
      status: "trial",
      daysRemaining: 14,
      expiryDate: null,
      formattedExpiry: null,
      isExpiringSoon: false,
    };
  }

  const nowMs = now.getTime();
  const expiryIso =
    sub.plan === "trial" ? sub.trialEndsAt : sub.currentPeriodEnd;

  if (!expiryIso) {
    // Paid plan without an expiry date is treated as expired unless valid date exists.
    return {
      status: "expired",
      daysRemaining: 0,
      expiryDate: null,
      formattedExpiry: null,
      isExpiringSoon: false,
    };
  }

  const expiryMs = new Date(expiryIso).getTime();
  if (!Number.isFinite(expiryMs)) {
    return {
      status: "expired",
      daysRemaining: 0,
      expiryDate: null,
      formattedExpiry: null,
      isExpiringSoon: false,
    };
  }

  const formattedExpiry = new Date(expiryMs).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const diffMs = expiryMs - nowMs;
  if (diffMs <= 0) {
    return {
      status: "expired",
      daysRemaining: 0,
      expiryDate: expiryIso,
      formattedExpiry,
      isExpiringSoon: false,
    };
  }

  const daysRemaining = Math.max(1, Math.ceil(diffMs / MS_PER_DAY));
  const status: SubscriptionStatus = sub.plan === "trial" ? "trial" : "active";

  return {
    status,
    daysRemaining,
    expiryDate: expiryIso,
    formattedExpiry,
    isExpiringSoon: status === "trial" && daysRemaining <= 3,
  };
}
