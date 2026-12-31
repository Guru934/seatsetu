import type { Metadata } from "next";
import React, { Suspense } from "react";
import { DemoApp } from "@/components/demo/DemoApp";

export const metadata: Metadata = {
  title: "Demo App — SeatSetu",
};

export default function DemoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
        </div>
      }
    >
      <DemoApp />
    </Suspense>
  );
}
