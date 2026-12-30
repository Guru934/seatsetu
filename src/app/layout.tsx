import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SeatSetu by Gps Labs — Study Library Seat Management",
  description:
    "Smart seat map, shift management, fee reminders, waiting list, and monthly reports built for self-study libraries in Patna.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-screen bg-[#FAF7F2] font-sans text-[#1C1917] antialiased selection:bg-[#CCFBF1] selection:text-[#115E59]">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
