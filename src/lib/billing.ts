/**
 * SeatSetu billing & manual UPI activation config.
 *
 * Guru: Jab aap apna Gps Labs business UPI ID add karna chahein,
 * niche PAYMENT_UPI_ID me daalein (jaise "gpslabs@upi").
 * Jab tak ye khaali hai, paywall par "Payment ke liye Gps Labs se sampark karein" dikhega.
 * Koi fake UPI ID mat rakhein.
 */
export const PAYMENT_UPI_ID = "gpslabs@slc";

export const PAYMENT_PAYEE_NAME = "Gps Labs - SeatSetu";

export const PLAN_PRICING = {
  basic: {
    name: "Basic",
    price: 499,
    periodLabel: "/month",
    tagline: "Chhoti library (up to 60 seats) ke liye",
  },
  pro: {
    name: "Pro",
    price: 999,
    periodLabel: "/month",
    tagline: "Badi & multi-branch libraries (unlimited seats)",
  },
} as const;

export function getSubscriptionUpiUrl(
  plan: "basic" | "pro",
  libraryName?: string
): string | null {
  const upi = PAYMENT_UPI_ID.trim();
  if (!upi) return null;
  const info = PLAN_PRICING[plan];
  const note = libraryName
    ? `SeatSetu ${info.name} - ${libraryName}`.slice(0, 60)
    : `SeatSetu ${info.name} Plan`;
  const params = new URLSearchParams({
    pa: upi,
    pn: PAYMENT_PAYEE_NAME,
    am: String(info.price),
    cu: "INR",
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}
