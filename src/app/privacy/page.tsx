import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy — SeatSetu",
};

export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
