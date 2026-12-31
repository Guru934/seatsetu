import { cleanPhoneForWhatsApp, getShiftLabel } from "./seat-utils";
import { Language, LibrarySettings, Shift } from "./types";

export const DEMO_JOIN_CODE = "nalanda-demo";

export function generateJoinCode(libraryName: string): string {
  const slug = libraryName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  const base = slug || "library";
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base}-${suffix}`;
}

export function getJoinUrl(joinCode: string): string {
  const code = (joinCode || "").trim();
  if (!code) return "";
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/join/${encodeURIComponent(code)}`;
  }
  return `https://seatsetu.vercel.app/join/${encodeURIComponent(code)}`;
}

export function getJoinConfirmationWhatsAppUrl(params: {
  studentName: string;
  studentPhone: string;
  seatLabel: string;
  shift: Shift;
  monthlyFee: number;
  settings: LibrarySettings;
  lang: Language;
  portalUrl?: string;
}): string {
  const phone = cleanPhoneForWhatsApp(params.studentPhone);
  const shiftName = getShiftLabel(params.settings, params.shift);
  const portalLine = params.portalUrl
    ? params.lang === "hinglish"
      ? `\n\nAapka personal Student Portal (seat, fee, UPI, study hours & attendance): ${params.portalUrl}`
      : `\n\nYour personal Student Portal (seat, fee, UPI, study hours & attendance): ${params.portalUrl}`
    : "";
  const message =
    params.lang === "hinglish"
      ? `Namaste ${params.studentName} ji! ${params.settings.libraryName} me aapki seat request approve ho gayi hai. Seat: ${params.seatLabel} (${shiftName}), Monthly fee: ₹${params.monthlyFee}.${
          params.settings.upiId ? ` UPI: ${params.settings.upiId}.` : ""
        } Swagat hai!${portalLine}`
      : `Hello ${params.studentName}! Your seat request at ${params.settings.libraryName} has been approved. Seat: ${params.seatLabel} (${shiftName}), Monthly fee: ₹${params.monthlyFee}.${
          params.settings.upiId ? ` UPI: ${params.settings.upiId}.` : ""
        } Welcome!${portalLine}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function getOwnerContactWhatsAppUrl(
  ownerPhone: string,
  libraryName: string,
  lang: Language
): string {
  const phone = cleanPhoneForWhatsApp(ownerPhone);
  const message =
    lang === "hinglish"
      ? `Namaste, maine ${libraryName} ke liye seat request bheji hai. Kripya confirm karein.`
      : `Hello, I just submitted a seat request for ${libraryName}. Please confirm.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function formatRelativeTimeShort(iso: string, lang: Language): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return lang === "hinglish" ? "Abhi" : "Just now";
  if (diffMin < 60) {
    return lang === "hinglish" ? `${diffMin}m pehle` : `${diffMin}m ago`;
  }
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) {
    return lang === "hinglish" ? `${diffHrs}h pehle` : `${diffHrs}h ago`;
  }
  const diffDays = Math.floor(diffHrs / 24);
  return lang === "hinglish" ? `${diffDays}d pehle` : `${diffDays}d ago`;
}
