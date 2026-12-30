import { Language } from "./types";

/**
 * Official Gps Labs / SeatSetu support contact configuration.
 *
 * IMPORTANT: Never display the raw WhatsApp phone number as visible text anywhere
 * on the site or app. Always render a WhatsApp logo/button that opens the wa.me URL.
 */
export const SUPPORT_EMAIL = "gpslabs.official@gmail.com";
export const SUPPORT_BRAND_NAME = "Gps Labs";
export const SUPPORT_PRODUCT_NAME = "SeatSetu";

// Used exclusively to build wa.me links — do not print on screen.
const SUPPORT_WA_PATH = "918797614591";

export type SupportMessageContext = "demo" | "support" | "renew" | "general";

export function getSupportWhatsAppUrl(
  lang: Language = "hinglish",
  context: SupportMessageContext = "demo",
  extra?: { libraryName?: string; email?: string }
): string {
  let text: string;
  if (context === "demo") {
    text =
      lang === "hinglish"
        ? "Namaste Gps Labs, mujhe SeatSetu ka demo chahiye. Apni library ke liye dekhna hai."
        : "Hello Gps Labs, I would like a demo of SeatSetu for my study library.";
  } else if (context === "renew") {
    const libPart = extra?.libraryName ? ` (${extra.libraryName})` : "";
    const emailPart = extra?.email ? ` | Email: ${extra.email}` : "";
    text =
      lang === "hinglish"
        ? `Namaste Gps Labs, mujhe SeatSetu plan renew/activate karwana hai${libPart}.${emailPart}`
        : `Hello Gps Labs, I need help renewing or activating my SeatSetu plan${libPart}.${emailPart}`;
  } else if (context === "support") {
    const libPart = extra?.libraryName ? ` (${extra.libraryName})` : "";
    text =
      lang === "hinglish"
        ? `Namaste Gps Labs, mujhe SeatSetu app me madad chahiye${libPart}.`
        : `Hello Gps Labs, I need support with SeatSetu${libPart}.`;
  } else {
    text =
      lang === "hinglish"
        ? "Namaste Gps Labs, SeatSetu ke baare me baat karni thi."
        : "Hello Gps Labs, I have a question about SeatSetu.";
  }

  return `https://wa.me/${SUPPORT_WA_PATH}?text=${encodeURIComponent(text)}`;
}

export function getSupportMailtoUrl(
  subject: string = "SeatSetu Support",
  body?: string
): string {
  const params = new URLSearchParams({ subject });
  if (body) params.set("body", body);
  return `mailto:${SUPPORT_EMAIL}?${params.toString()}`;
}

export interface SupportFaqItem {
  q: string;
  a: string;
}

export function getSupportFaqs(lang: Language): SupportFaqItem[] {
  if (lang === "hinglish") {
    return [
      {
        q: "14-din ka free trial kaise kaam karta hai?",
        a: "Signup karte hi 14 din ke saare features free milte hain. Koi card ya UPI pehle nahi dena. Pasand aaye tab hi plan lein.",
      },
      {
        q: "Payment aur activation kaise hota hai?",
        a: "Plan page se UPI (gpslabs@slc) par ₹499/mahina ya ₹4,990/saal pay karein aur WhatsApp/email par apna library naam bhej dein. Verification ke baad plan turant activate/extend ho jata hai.",
      },
      {
        q: "Mera data aur students ki details safe hain?",
        a: "Haan. Har library ka data alag aur secured cloud database me rehta hai. Sirf aap (ya aapke invite kiye hue staff) apne permissions ke hisaab se dekh sakte hain.",
      },
      {
        q: "Purane register ya Excel ke students kaise daalein?",
        a: "App ke andar Bulk Import hai — CSV file upload karein ya Excel/Sheets se seedha copy-paste karke saare students ek saath add karein.",
      },
      {
        q: "Kya ye sirf Patna ki libraries ke liye hai?",
        a: "Nahi! Made in Patna hai, par SeatSetu India ki kisi bhi self-study library ke liye bana hai — aap apni city, tables, shifts aur fees khud set kar sakte hain.",
      },
    ];
  }

  return [
    {
      q: "How does the 14-day free trial work?",
      a: "You get full access to every feature for 14 days right after signup. No card or upfront UPI needed — subscribe only if it fits your library.",
    },
    {
      q: "How do I pay and activate my plan?",
      a: "Pay ₹499/month or ₹4,990/year via UPI (gpslabs@slc) from the Plan page and share your library name on WhatsApp or email. Once verified, we activate or extend your subscription.",
    },
    {
      q: "Is my library and student data safe?",
      a: "Yes. Every library is isolated in a secured cloud database with strict access control. Only you and the staff members you invite can view what you allow.",
    },
    {
      q: "Can I import students from Excel or my old register?",
      a: "Yes. Use the built-in Bulk Import tool to upload a CSV file or copy-paste directly from Excel/Google Sheets — no technical setup required.",
    },
    {
      q: "Is SeatSetu only for libraries in Patna?",
      a: "No! It is made in Patna, built for self-study libraries everywhere. You can configure your own city, halls, tables, shifts, and fees.",
    },
  ];
}
