import type { Metadata } from "next";
import React from "react";
import { LoginView } from "@/components/auth/LoginView";

export const metadata: Metadata = {
  title: "Login & Sign Up — SeatSetu",
};

export default function LoginPage() {
  return <LoginView />;
}
