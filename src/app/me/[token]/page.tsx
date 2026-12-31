import type { Metadata } from "next";
import React from "react";
import { StudentPortalPage } from "@/components/portal/StudentPortalPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student Portal — SeatSetu",
};

export default async function PortalRoute(context: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await context.params;
  return <StudentPortalPage token={token} />;
}
