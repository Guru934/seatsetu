import React from "react";
import { JoinRequestPage } from "@/components/join/JoinRequestPage";

interface PageProps {
  params: Promise<{ code: string }>;
}

export default async function JoinCodePage({ params }: PageProps) {
  const { code } = await params;
  return <JoinRequestPage joinCode={code} />;
}
