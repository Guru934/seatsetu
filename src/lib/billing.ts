import { BillingCycle, SubscriptionPlan } from "./types";

/**
 * SeatSetu single-plan billing & manual UPI activation config.
 *
 * Guru: PAYMENT_UPI_ID gpslabs@slc hi rahega.
 * Payment ke baad activation /admin dashboard se manual hoga.
 */
export const PAYMENT_UPI_ID = "gpslabs@slc";

export const PAYMENT_PAYEE_NAME = "Gps Labs - SeatSetu";

export const SEATSETU_PLAN = {
  id: "standard" as const,
  name: "SeatSetu",
  regularMonthlyPrice: 599,
  monthlyPrice: 499,
  yearlyPrice: 4990,
  trialDays: 14,
} as const;

export const BILLING_CYCLES: Record<
  BillingCycle,
  { price: number; regularPrice: number; months: number; label: string }
> = {
  monthly: {
    price: SEATSETU_PLAN.monthlyPrice,
    regularPrice: SEATSETU_PLAN.regularMonthlyPrice,
    months: 1,
    label: "Monthly",
  },
  yearly: {
    price: SEATSETU_PLAN.yearlyPrice,
    regularPrice: SEATSETU_PLAN.regularMonthlyPrice * 12,
    months: 12,
    label: "Yearly",
  },
};

export function isPaidPlan(plan: SubscriptionPlan | undefined): boolean {
  return plan === "standard" || plan === "basic" || plan === "pro";
}

export function getPlanDisplayName(
  plan: SubscriptionPlan | undefined,
  includeLegacy = false
): string {
  if (!plan || plan === "trial") return "Free Trial";
  if (includeLegacy && (plan === "basic" || plan === "pro")) {
    return `${SEATSETU_PLAN.name} (Legacy ${plan === "pro" ? "Pro" : "Basic"})`;
  }
  return SEATSETU_PLAN.name;
}

export function getSubscriptionUpiUrl(
  cycle: BillingCycle = "monthly",
  libraryName?: string
): string | null {
  const upi = PAYMENT_UPI_ID.trim();
  if (!upi) return null;
  const info = BILLING_CYCLES[cycle];
  const note = libraryName
    ? `SeatSetu ${info.label} - ${libraryName}`.slice(0, 60)
    : `SeatSetu ${info.label} Plan`;
  const params = new URLSearchParams({
    pa: upi,
    pn: PAYMENT_PAYEE_NAME,
    am: String(info.price),
    cu: "INR",
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}
