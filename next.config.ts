import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow opening the dev server from phone on LAN / Tailscale
  allowedDevOrigins: ["10.38.142.159", "100.117.15.52"],
  turbopack: { root: process.cwd() },
};

export default nextConfig;
