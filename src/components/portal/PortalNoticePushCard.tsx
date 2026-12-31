"use client";

import React, { useEffect, useState } from "react";
import { IconBell, IconCheck, IconShare } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { usePwa } from "@/components/PwaProvider";
import {
  getCurrentPushSubscription,
  isPushSupported,
  urlBase64ToUint8Array,
} from "@/lib/pwa";
import { buildReviewStorageScope } from "@/lib/review-prompt";

interface PortalNoticePushCardProps {
  token: string;
  isDemo: boolean;
}

export function PortalNoticePushCard({
  token,
  isDemo,
}: PortalNoticePushCardProps) {
  const { lang } = useLanguage();
  const isHi = lang === "hinglish";
  const { isIos, isInstalled } = usePwa();

  const demoStorageKey = `seatsetu_portal_notice_push_demo:${buildReviewStorageScope(token)}`;
  const [supported, setSupported] = useState(true);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const iosNeedsInstall = isIos && !isInstalled && !isDemo;

  useEffect(() => {
    if (isDemo) {
      try {
        setSubscribed(localStorage.getItem(demoStorageKey) === "1");
      } catch {
        setSubscribed(false);
      }
      return;
    }

    if (!isPushSupported()) {
      setSupported(false);
      return;
    }

    let active = true;
    getCurrentPushSubscription().then((sub) => {
      if (active) setSubscribed(Boolean(sub));
    });
    return () => {
      active = false;
    };
  }, [demoStorageKey, isDemo]);

  async function handleToggle() {
    setErrorMsg(null);
    setStatusMsg(null);

    if (isDemo) {
      const next = !subscribed;
      setSubscribed(next);
      try {
        localStorage.setItem(demoStorageKey, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      setStatusMsg(
        next
          ? isHi
            ? "Demo me opt-in chalu ho gaya. Real portal me naye notice par phone notification aayegi."
            : "Enabled in demo. On a live portal, you'll receive alerts when a new notice is published."
          : isHi
          ? "Notice alert band kar diya gaya."
          : "Notice alerts turned off."
      );
      return;
    }

    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!vapidKey) {
      setErrorMsg(
        isHi
          ? "Notifications abhi setup nahi hain. Portal par hi notice dikhega."
          : "Push notifications are not configured yet. Notices will still appear here."
      );
      return;
    }

    setBusy(true);
    try {
      if (subscribed) {
        const sub = await getCurrentPushSubscription();
        if (sub) {
          await fetch(`/api/portal/${encodeURIComponent(token)}/push`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
        setSubscribed(false);
        setStatusMsg(
          isHi
            ? "Notice notifications band ho gayi."
            : "Notice notifications turned off."
        );
        return;
      }

      if (Notification.permission === "denied") {
        setErrorMsg(
          isHi
            ? "Browser settings me notification blocked hai. Allow karke dobara try karein."
            : "Notifications are blocked in your browser settings. Please allow them and try again."
        );
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setErrorMsg(
          isHi
            ? "Notification permission nahi mili."
            : "Notification permission was not granted."
        );
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        }));

      const res = await fetch(`/api/portal/${encodeURIComponent(token)}/push`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });

      if (res.status === 503) {
        setErrorMsg(
          isHi
            ? "Server update pending hai. Thodi der baad try karein."
            : "Server update pending. Please try again later."
        );
        return;
      }
      if (!res.ok) {
        throw new Error("save_failed");
      }

      setSubscribed(true);
      setStatusMsg(
        isHi
          ? "Chalu ho gaya! Owner naya notice lagayenge to phone par khabar aa jayegi."
          : "Enabled! You'll get a notification whenever the owner posts a notice."
      );
    } catch {
      setErrorMsg(
        isHi
          ? "Notification chalu nahi ho saki. Dobara try karein."
          : "Could not enable notifications. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#E7E2D9] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              subscribed
                ? "bg-[#EFFAF5] text-[#065F46]"
                : "bg-[#EEF6F4] text-teal-800"
            }`}
          >
            <IconBell className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#1C1917]">
              {isHi ? "Notice ki khabar paayein" : "Get notice alerts"}
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#57534E]">
              {isHi
                ? "Holiday ya zaruri library notice aate hi seedha phone par chhota alert milega."
                : "Receive a short phone alert whenever the library owner publishes a notice."}
            </p>
          </div>
        </div>

        {!iosNeedsInstall && (supported || isDemo) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggle()}
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition disabled:opacity-60 ${
              subscribed
                ? "border border-emerald-200 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100"
                : "bg-teal-700 text-white hover:bg-teal-800"
            }`}
          >
            {subscribed && <IconCheck className="h-3.5 w-3.5" />}
            {busy
              ? "..."
              : subscribed
              ? isHi
                ? "Chalu hai"
                : "On"
              : isHi
              ? "Chalu karein"
              : "Enable"}
          </button>
        )}
      </div>

      {iosNeedsInstall && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-[#F3DFB6] bg-[#FEF9EC] px-3 py-2 text-[11px] leading-relaxed text-[#78350F]">
          <IconShare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
          <span>
            {isHi
              ? "iPhone par notice notification ke liye pehle is portal ko Home Screen par add karein (Share → Add to Home Screen), phir icon se kholkar yahan chalu karein."
              : "On iPhone, notice notifications only work after adding this portal to your Home Screen (Share → Add to Home Screen), then open it from the icon."}
          </span>
        </p>
      )}

      {!iosNeedsInstall && !supported && !isDemo && (
        <p className="mt-2.5 rounded-xl bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#57534E]">
          {isHi
            ? "Is browser me push notification support nahi hai. Notice aap yahan portal par dekh sakte hain."
            : "Push notifications are not supported in this browser. Notices will still appear here."}
        </p>
      )}

      {statusMsg && (
        <p className="mt-2 text-[11px] font-medium text-[#065F46]">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p className="mt-2 text-[11px] font-medium text-rose-700">
          {errorMsg}
        </p>
      )}
      {isDemo && !statusMsg && (
        <p className="mt-2 text-[10px] text-[#78716C]">
          {isHi
            ? "Demo preview: yahan sirf opt-in UI dikhaya gaya hai, asli notification nahi jayegi."
            : "Demo preview: opt-in UI only, no real push notification is sent."}
        </p>
      )}
    </div>
  );
}
