import type { Metadata } from "next";
import React from "react";
import { StudentPortalPage } from "@/components/portal/StudentPortalPage";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await context.params;
  const encoded = encodeURIComponent(token);
  return {
    title: "Student Portal — SeatSetu",
    manifest: `/me/${encoded}/manifest.webmanifest`,
    appleWebApp: {
      capable: true,
      title: "Study Portal",
      statusBarStyle: "default",
    },
  };
}

export default async function PortalRoute(context: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await context.params;
  return <StudentPortalPage token={token} />;
}
