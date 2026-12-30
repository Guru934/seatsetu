"use client";

import React, { useEffect, useState } from "react";
import {
  IconAlert,
  IconBell,
  IconCheck,
  IconShare,
  IconSmartphone,
} from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { usePwa } from "@/components/PwaProvider";
import {
  getCurrentPushSubscription,
  isPushSupported,
  urlBase64ToUint8Array,
} from "@/lib/pwa";
import { getSupabaseClient } from "@/lib/supabase";

interface NotificationsCardProps {
  isDemo?: boolean;
  libraryId?: string;
}

const DEMO_NOTIF_KEY = "seatsetu_demo_notifications_on";

export function NotificationsCard({
  isDemo = false,
  libraryId,
}: NotificationsCardProps) {
  const { t } = useLanguage();
  const { isInstalled, canInstall, isIos, triggerInstall } = usePwa();

  const [supported, setSupported] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const pushOk = isPushSupported();
    setSupported(pushOk);
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermission(Notification.permission);
    }

    if (isDemo) {
      try {
        setEnabled(localStorage.getItem(DEMO_NOTIF_KEY) === "1");
      } catch {
        setEnabled(false);
      }
      return;
    }

    if (pushOk) {
      getCurrentPushSubscription().then((sub) => {
        setEnabled(Boolean(sub));
      });
    }
  }, [isDemo]);

  async function getAccessToken(): Promise<string | null> {
    const supabase = getSupabaseClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  async function handleToggle() {
    setStatusMsg(null);

    if (isDemo) {
      const next = !enabled;
      setEnabled(next);
      try {
        localStorage.setItem(DEMO_NOTIF_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      setStatusMsg({
        type: "ok",
        text: next ? t.notifications.demoEnabled : t.notifications.disabledMsg,
      });
      return;
    }

    if (!supported) {
      setStatusMsg({ type: "error", text: t.notifications.unsupported });
      return;
    }

    setBusy(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        setStatusMsg({ type: "error", text: t.notifications.errAuth });
        return;
      }

      if (enabled) {
        const sub = await getCurrentPushSubscription();
        if (sub) {
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
        setEnabled(false);
        setStatusMsg({ type: "ok", text: t.notifications.disabledMsg });
        return;
      }

      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
      if (!vapidPublicKey || !libraryId) {
        setStatusMsg({ type: "error", text: t.notifications.errNotConfigured });
        return;
      }

      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        setStatusMsg({ type: "error", text: t.notifications.permissionDenied });
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          libraryId,
          subscription: sub.toJSON(),
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || t.notifications.errGeneric);
      }

      setEnabled(true);
      setStatusMsg({ type: "ok", text: t.notifications.enabledMsg });
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : t.notifications.errGeneric,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleTestNotification() {
    setStatusMsg(null);

    if (isDemo) {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(t.notifications.demoTestTitle, {
            body: t.notifications.demoTestBody,
            icon: "/icons/icon-192.png",
          });
        } catch {
          // ignore desktop notification fallback
        }
      }
      setStatusMsg({ type: "ok", text: t.notifications.demoTestSent });
      return;
    }

    setBusy(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        setStatusMsg({ type: "error", text: t.notifications.errAuth });
        return;
      }
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || t.notifications.errGeneric);
      }
      setStatusMsg({ type: "ok", text: t.notifications.testSent });
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : t.notifications.errGeneric,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
      {/* Notifications Header & Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF6F4] text-teal-800">
            <IconBell className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.notifications.title}
            </h2>
            <p className="text-xs text-[#57534E]">{t.notifications.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy || (!isDemo && !supported)}
          onClick={() => void handleToggle()}
          className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition disabled:opacity-60 ${
            enabled
              ? "border border-emerald-300 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100"
              : "bg-teal-700 text-white hover:bg-teal-800"
          }`}
        >
          {enabled ? (
            <>
              <IconCheck className="h-4 w-4" />
              {t.notifications.onLabel}
            </>
          ) : (
            t.notifications.enableBtn
          )}
        </button>
      </div>

      {/* Browser support / denied notes */}
      {!isDemo && !supported && (
        <div className="flex items-start gap-2 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] px-3 py-2.5 text-xs text-[#92400E]">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t.notifications.unsupported}</span>
        </div>
      )}

      {!isDemo && supported && permission === "denied" && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-[#FDF0F2] px-3 py-2.5 text-xs text-[#881337]">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t.notifications.permissionDenied}</span>
        </div>
      )}

      {isDemo && (
        <p className="rounded-xl bg-[#FEF6E4] px-3 py-2 text-[11px] font-medium text-[#92400E]">
          {t.notifications.demoPreviewNote}
        </p>
      )}

      {/* Event list */}
      <ul className="grid gap-2 text-xs text-[#44403C] sm:grid-cols-3">
        <li className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2">
          {t.notifications.eventJoin}
        </li>
        <li className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2">
          {t.notifications.eventFees}
        </li>
        <li className="rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2">
          {t.notifications.eventTrial}
        </li>
      </ul>

      {statusMsg && (
        <p
          className={`rounded-xl px-3 py-2 text-xs font-medium ${
            statusMsg.type === "ok"
              ? "border border-emerald-200 bg-[#EFFAF5] text-[#065F46]"
              : "border border-rose-200 bg-[#FDF0F2] text-[#881337]"
          }`}
        >
          {statusMsg.text}
        </p>
      )}

      {/* Test notification button */}
      {(enabled || isDemo) && (
        <div className="flex items-center justify-between gap-2 border-t border-[#E7E2D9] pt-3">
          <span className="text-[11px] text-[#57534E]">
            {t.notifications.privacyNote}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleTestNotification()}
            className="min-h-[38px] shrink-0 rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2] disabled:opacity-60"
          >
            {t.notifications.testBtn}
          </button>
        </div>
      )}

      {/* Install App section inside Settings (hidden once installed) */}
      {!isInstalled && (canInstall || isIos) && (
        <div className="rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <IconSmartphone className="mt-0.5 h-4.5 w-4.5 shrink-0 text-teal-800" />
              <div>
                <p className="text-xs font-semibold text-[#134E4A]">
                  {t.pwa.bannerTitle}
                </p>
                <p className="mt-0.5 text-[11px] text-[#115E59]">
                  {canInstall ? t.pwa.bannerSub : t.pwa.iosBannerSub}
                </p>
                {!canInstall && isIos && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#134E4A]">
                    <IconShare className="h-3.5 w-3.5" />
                    {t.pwa.iosSteps}
                  </p>
                )}
              </div>
            </div>
            {canInstall && (
              <button
                type="button"
                onClick={() => void triggerInstall()}
                className="min-h-[38px] shrink-0 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                {t.pwa.installBtn}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
