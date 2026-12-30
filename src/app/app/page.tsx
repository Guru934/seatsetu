import React, { Suspense } from "react";
import { AppShell } from "@/components/app/AppShell";

export default function AppPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
        </div>
      }
    >
      <AppShell />
    </Suspense>
  );
}
