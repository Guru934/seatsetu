import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageProvider";
import { PwaProvider } from "@/components/PwaProvider";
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
    "Smart seat map, shift management, fee reminders, QR attendance, and profit reports for self-study libraries. Made in Patna by Gps Labs.",
  applicationName: "SeatSetu",
  appleWebApp: {
    capable: true,
    title: "SeatSetu",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "SeatSetu by Gps Labs — Study Library Seat Management",
    description:
      "Smart seat map, shift management, fee reminders, QR attendance, and profit reports for self-study libraries.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "SeatSetu by Gps Labs" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SeatSetu by Gps Labs — Study Library Seat Management",
    description:
      "Smart seat map, shift management, fee reminders, QR attendance, and profit reports for self-study libraries.",
    images: ["/og-image.png"],
  },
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
        <LanguageProvider>
          <PwaProvider>{children}</PwaProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
