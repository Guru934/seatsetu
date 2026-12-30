import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SeatSetu by Gps Labs — Patna Study Library Seat Management",
  description:
    "Register aur WhatsApp ka jhanjhat khatam. Patna ke self-study libraries ke liye smart seat map, fee reminders, shift management aur waiting list SaaS.",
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
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-teal-100 selection:text-teal-900">
        {children}
      </body>
    </html>
  );
}
