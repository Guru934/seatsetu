"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { IconRefresh, IconShare, IconSmartphone, IconX } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { isIosSafari, isStandaloneApp } from "@/lib/pwa";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const BANNER_DISMISS_KEY = "seatsetu_pwa_banner_dismissed";

interface PwaContextValue {
  isInstalled: boolean;
  canInstall: boolean;
  isIos: boolean;
  updateReady: boolean;
  triggerInstall: () => Promise<boolean>;
  applyUpdate: () => void;
}

const PwaContext = createContext<PwaContextValue>({
  isInstalled: false,
  canInstall: false,
  isIos: false,
  updateReady: false,
  triggerInstall: async () => false,
  applyUpdate: () => {},
});

export function usePwa(): PwaContextValue {
  return useContext(PwaContext);
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const isPortalRoute = Boolean(pathname?.startsWith("/me/"));
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(true);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);

  useEffect(() => {
    const standalone = isStandaloneApp();
    setIsInstalled(standalone);
    setIsIos(isIosSafari());
    try {
      setBannerDismissed(localStorage.getItem(BANNER_DISMISS_KEY) === "1");
    } catch {
      setBannerDismissed(false);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setPromptEvent(null);
      setIosGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    // Register Service Worker
    if ("serviceWorker" in navigator) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          if (reg.waiting && navigator.serviceWorker.controller) {
            waitingWorkerRef.current = reg.waiting;
            setUpdateReady(true);
          }

          reg.addEventListener("updatefound", () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener("statechange", () => {
              if (
                newWorker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                waitingWorkerRef.current = newWorker;
                setUpdateReady(true);
              }
            });
          });
        })
        .catch(() => {
          // Ignore SW registration failures in unsupported contexts
        });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<boolean> => {
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
      setPromptEvent(null);
      return true;
    }
    return false;
  }, [promptEvent]);

  const applyUpdate = useCallback(() => {
    if (waitingWorkerRef.current) {
      waitingWorkerRef.current.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }, []);

  const dismissBanner = () => {
    setBannerDismissed(true);
    setIosGuideOpen(false);
    try {
      localStorage.setItem(BANNER_DISMISS_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const showInstallBanner =
    !isPortalRoute &&
    !isInstalled &&
    !bannerDismissed &&
    (Boolean(promptEvent) || isIos);

  return (
    <PwaContext.Provider
      value={{
        isInstalled,
        canInstall: Boolean(promptEvent),
        isIos,
        updateReady,
        triggerInstall,
        applyUpdate,
      }}
    >
      {children}

      {/* New version available prompt (dismissible, bottom-anchored so it never covers top nav) */}
      {updateReady && !updateDismissed && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-24px)] max-w-md -translate-x-1/2 items-center justify-between gap-2.5 rounded-2xl border border-[#CCE3DF] bg-[#115E59] px-3.5 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-5"
        >
          <span className="min-w-0 flex-1">{t.pwa.updateReady}</span>
          <button
            type="button"
            onClick={applyUpdate}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 text-xs font-semibold text-[#115E59] transition hover:bg-[#EEF6F4]"
          >
            <IconRefresh className="h-3.5 w-3.5" />
            {t.pwa.updateBtn}
          </button>
          <button
            type="button"
            onClick={() => setUpdateDismissed(true)}
            aria-label={t.common.closeModal}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Subtle dismissible install banner (compact single bar on mobile, corner floating card on desktop) */}
      {showInstallBanner && (!updateReady || updateDismissed) && (
        <div className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-24px)] max-w-md -translate-x-1/2 rounded-2xl border border-[#CCE3DF] bg-white px-3 py-2.5 shadow-lg sm:p-3.5 md:bottom-5 md:left-auto md:right-5 md:max-w-sm md:translate-x-0">
          <div className="flex items-center gap-2.5 sm:items-start sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white sm:h-9 sm:w-9">
              <IconSmartphone className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#1C1917]">
                {t.pwa.bannerTitle}
              </p>
              <p className="mt-0.5 hidden text-[11px] text-[#57534E] sm:block">
                {promptEvent ? t.pwa.bannerSub : t.pwa.iosBannerSub}
              </p>
              {iosGuideOpen && (
                <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-[11px] font-medium text-[#1C1917]">
                  <IconShare className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                  <span>{t.pwa.iosSteps}</span>
                </p>
              )}
              <div className="mt-2.5 hidden items-center gap-2 sm:flex">
                {promptEvent ? (
                  <button
                    type="button"
                    onClick={() => void triggerInstall()}
                    className="min-h-[34px] rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                  >
                    {t.pwa.installBtn}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIosGuideOpen((v) => !v)}
                    className="min-h-[34px] rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                  >
                    {t.pwa.iosHowBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="min-h-[34px] rounded-xl px-2.5 text-xs font-medium text-[#57534E] hover:bg-[#F4EFE6]"
                >
                  {t.pwa.notNow}
                </button>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:hidden">
              {promptEvent ? (
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  className="min-h-[32px] whitespace-nowrap rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white"
                >
                  {t.pwa.installBtn}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIosGuideOpen((v) => !v)}
                  className="min-h-[32px] whitespace-nowrap rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white"
                >
                  {t.pwa.iosHowBtn}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={dismissBanner}
              aria-label={t.common.closeModal}
              className="shrink-0 rounded-lg p-1 text-[#78716C] hover:bg-[#F4EFE6] hover:text-[#1C1917]"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}
