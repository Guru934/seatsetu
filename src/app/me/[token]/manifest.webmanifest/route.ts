import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token?.trim() || "";
  const encodedToken = encodeURIComponent(cleanToken);
  const startUrl = cleanToken ? `/me/${encodedToken}` : "/me";

  let appName = "My Study Portal — SeatSetu";
  let shortName = "Study Portal";

  if (cleanToken && !cleanToken.startsWith("demo-token-")) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      const { data: student } = await admin
        .from("students")
        .select("name, library_id, status")
        .eq("portal_token", cleanToken)
        .maybeSingle();

      if (student && student.status === "active") {
        const { data: lib } = await admin
          .from("libraries")
          .select("name")
          .eq("id", student.library_id)
          .maybeSingle();

        if (lib?.name) {
          const libName = String(lib.name).trim();
          const firstName = String(student.name || "").trim().split(/\s+/)[0];
          appName = firstName ? `${firstName} — ${libName}` : libName;
          shortName =
            libName.length <= 12 ? libName : `${libName.slice(0, 11).trim()}…`;
        }
      }
    }
  } else if (cleanToken.startsWith("demo-token-")) {
    appName = "My Study Portal — Demo";
    shortName = "Study Portal";
  }

  const manifest = {
    name: appName,
    short_name: shortName,
    description:
      "Student study portal — seat details, attendance QR scan, study hours, receipts, and library notices.",
    start_url: startUrl,
    scope: startUrl,
    display: "standalone",
    orientation: "portrait-primary",
    theme_color: "#0f766e",
    background_color: "#FAF7F2",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
