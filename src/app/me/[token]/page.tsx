import React from "react";
import { StudentPortalPage } from "@/components/portal/StudentPortalPage";

export const dynamic = "force-dynamic";

export default async function PortalRoute(context: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await context.params;
  return <StudentPortalPage token={token} />;
}
