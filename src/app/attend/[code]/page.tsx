import type { Metadata } from "next";
import React, { Suspense } from "react";
import { AttendCheckInPage } from "@/components/attend/AttendCheckInPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "QR Attendance — SeatSetu",
};

export default async function AttendRoute(context: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await context.params;
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
          <div className="h-7 w-7 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
        </div>
      }
    >
      <AttendCheckInPage joinCode={code} />
    </Suspense>
  );
}
