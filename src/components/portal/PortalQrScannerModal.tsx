"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "@/components/Modal";
import { IconAlert, IconCheck, IconQrCode } from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ATTEND_DEDUPE_WINDOW_MS,
  formatTimeIST,
  getDemoStaticAttendanceCode,
  getISTDateISO,
  parseAttendanceQrValue,
} from "@/lib/attendance";
import { DEMO_JOIN_CODE } from "@/lib/join-utils";
import { generateId, loadState, saveState } from "@/lib/store";

interface PortalQrScannerModalProps {
  open: boolean;
  onClose: () => void;
  token: string;
  libraryName: string;
  expectedJoinCode?: string;
  isDemo: boolean;
  onAttendanceUpdated: () => void;
}

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorLike;

type JsQrFn = typeof import("jsqr").default;

const JSQR_SCAN_INTERVAL_MS = 200;
const JSQR_MAX_WIDTH = 640;

type ScanPhase =
  | "starting"
  | "scanning"
  | "submitting"
  | "success"
  | "unsupported"
  | "permission_denied"
  | "error";

interface ScanResult {
  action: "check_in" | "check_out";
  deduplicated?: boolean;
  checkIn?: string;
  checkOut?: string | null;
}

export function PortalQrScannerModal({
  open,
  onClose,
  token,
  libraryName,
  expectedJoinCode,
  isDemo,
  onAttendanceUpdated,
}: PortalQrScannerModalProps) {
  const { lang } = useLanguage();
  const isHi = lang === "hinglish";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const jsQrRef = useRef<JsQrFn | null>(null);
  const scanSessionRef = useRef(0);
  const handlingRef = useRef(false);
  const onAttendanceUpdatedRef = useRef(onAttendanceUpdated);
  const startScannerRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    onAttendanceUpdatedRef.current = onAttendanceUpdated;
  }, [onAttendanceUpdated]);

  const [phase, setPhase] = useState<ScanPhase>("starting");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [result, setResult] = useState<ScanResult | null>(null);

  const stopCamera = useCallback(() => {
    scanSessionRef.current += 1;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const submitAttendance = useCallback(
    async (scannedJoinCode: string, scannedStaticCode: string) => {
      if (handlingRef.current) return;
      handlingRef.current = true;
      stopCamera();
      setPhase("submitting");
      setErrorMsg("");

      // Client-side fast check for wrong library when joinCode is known
      const targetJoin = expectedJoinCode?.trim();
      if (
        targetJoin &&
        scannedJoinCode.toLowerCase() !== targetJoin.toLowerCase()
      ) {
        setPhase("error");
        setErrorMsg(
          isHi
            ? `Galat library ka QR hai! Ye aapki library (${libraryName}) ka QR code nahi hai.`
            : `Wrong library QR! This QR does not belong to ${libraryName}.`
        );
        handlingRef.current = false;
        return;
      }

      if (isDemo) {
        try {
          const state = loadState();
          const demoJoin = state.settings.joinCode || DEMO_JOIN_CODE;
          if (scannedJoinCode.toLowerCase() !== demoJoin.toLowerCase()) {
            setPhase("error");
            setErrorMsg(
              isHi
                ? `Galat library ka QR hai! Ye aapki library (${libraryName}) ka QR code nahi hai.`
                : `Wrong library QR! This QR does not belong to ${libraryName}.`
            );
            handlingRef.current = false;
            return;
          }
          const expectedCode =
            state.settings.attendanceCode || getDemoStaticAttendanceCode(demoJoin);
          if (scannedStaticCode !== expectedCode) {
            setPhase("error");
            setErrorMsg(
              isHi
                ? "Ye QR code ab active nahi hai. Library me laga naya QR scan karein."
                : "This QR code is no longer active. Please scan the latest QR poster."
            );
            handlingRef.current = false;
            return;
          }

          const student = state.students.find((s) => s.portalToken === token);
          if (!student) {
            setPhase("error");
            setErrorMsg(isHi ? "Student nahi mila." : "Student not found.");
            handlingRef.current = false;
            return;
          }

          const dateISO = getISTDateISO();
          const now = new Date();
          const nowIso = now.toISOString();
          const attendance = [...(state.attendance ?? [])];
          const todayRows = attendance
            .filter((r) => r.studentId === student.id && r.attendanceDate === dateISO)
            .sort((a, b) => b.checkIn.localeCompare(a.checkIn));
          const openRow = todayRows.find((r) => !r.checkOut);
          const lastClosed = todayRows.find((r) => Boolean(r.checkOut));

          let nextResult: ScanResult;
          if (openRow) {
            const elapsedMs = now.getTime() - new Date(openRow.checkIn).getTime();
            if (elapsedMs >= 0 && elapsedMs < ATTEND_DEDUPE_WINDOW_MS) {
              nextResult = {
                action: "check_in",
                deduplicated: true,
                checkIn: openRow.checkIn,
                checkOut: null,
              };
            } else {
              const idx = attendance.findIndex((r) => r.id === openRow.id);
              if (idx !== -1) {
                attendance[idx] = { ...attendance[idx], checkOut: nowIso };
              }
              nextResult = {
                action: "check_out",
                checkIn: openRow.checkIn,
                checkOut: nowIso,
              };
              saveState({ ...state, attendance });
            }
          } else {
            const sinceClose = lastClosed?.checkOut
              ? now.getTime() - new Date(lastClosed.checkOut).getTime()
              : Infinity;
            if (sinceClose >= 0 && sinceClose < ATTEND_DEDUPE_WINDOW_MS && lastClosed) {
              nextResult = {
                action: "check_out",
                deduplicated: true,
                checkIn: lastClosed.checkIn,
                checkOut: lastClosed.checkOut,
              };
            } else {
              attendance.unshift({
                id: generateId("att"),
                studentId: student.id,
                attendanceDate: dateISO,
                checkIn: nowIso,
                checkOut: null,
                source: "qr",
              });
              saveState({ ...state, attendance });
              nextResult = {
                action: "check_in",
                checkIn: nowIso,
                checkOut: null,
              };
            }
          }

          setResult(nextResult);
          setPhase("success");
          onAttendanceUpdatedRef.current();
          handlingRef.current = false;
          return;
        } catch {
          setPhase("error");
          setErrorMsg(
            isHi
              ? "Demo attendance update nahi ho saki. Dobara try karein."
              : "Could not update demo attendance. Please try again."
          );
          handlingRef.current = false;
          return;
        }
      }

      try {
        const res = await fetch("/api/attendance/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: scannedJoinCode,
            attendanceCode: scannedStaticCode,
            portalToken: token,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          action?: "check_in" | "check_out";
          deduplicated?: boolean;
          checkIn?: string;
          checkOut?: string | null;
        };

        if (!res.ok || !json.ok || !json.action) {
          let msg = isHi
            ? "Attendance mark nahi ho saki. Dobara try karein."
            : "Could not mark attendance. Please try again.";
          if (json.error === "wrong_library" || json.error === "student_not_found") {
            msg = isHi
              ? `Galat library ka QR hai! Ye aapki library (${libraryName}) ka QR code nahi hai.`
              : `Wrong library QR! This QR does not belong to ${libraryName}.`;
          } else if (json.error === "code_replaced") {
            msg = isHi
              ? "Ye QR code badal diya gaya hai. Library ka naya poster QR scan karein."
              : "This QR code has been replaced. Please scan the latest QR poster.";
          } else if (json.error === "library_not_found" || json.error === "invalid_qr") {
            msg = isHi
              ? "Ye SeatSetu ka valid attendance QR nahi hai."
              : "This is not a valid SeatSetu attendance QR code.";
          } else if (json.error === "rate_limited") {
            msg = isHi
              ? "Bahut jaldi koshish hui. Thodi der baad try karein."
              : "Too many attempts. Please wait a moment and try again.";
          }
          setPhase("error");
          setErrorMsg(msg);
          handlingRef.current = false;
          return;
        }

        setResult({
          action: json.action,
          deduplicated: json.deduplicated,
          checkIn: json.checkIn,
          checkOut: json.checkOut,
        });
        setPhase("success");
        onAttendanceUpdatedRef.current();
      } catch {
        setPhase("error");
        setErrorMsg(
          isHi
            ? "Network error. Internet check karke dobara scan karein."
            : "Network error. Please check your connection and try again."
        );
      } finally {
        handlingRef.current = false;
      }
    },
    [expectedJoinCode, isDemo, isHi, libraryName, stopCamera, token]
  );

  const handleDecodedValue = useCallback(
    async (raw: string): Promise<boolean> => {
      const trimmed = raw.trim();
      if (!trimmed) return false;
      const parsed = parseAttendanceQrValue(trimmed);
      if (!parsed) {
        stopCamera();
        setPhase("error");
        setErrorMsg(
          isHi
            ? "Ye SeatSetu library ka attendance QR nahi hai. Sahi poster QR scan karein."
            : "This is not a SeatSetu attendance QR code. Please scan the library poster QR."
        );
        return true;
      }
      await submitAttendance(parsed.joinCode, parsed.attendanceCode);
      return true;
    },
    [isHi, stopCamera, submitAttendance]
  );

  const startScanner = useCallback(async () => {
    stopCamera();
    const sessionId = scanSessionRef.current;
    handlingRef.current = false;
    setErrorMsg("");
    setResult(null);

    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setPhase("unsupported");
      return;
    }

    // Prefer native BarcodeDetector when available; otherwise fall back to jsQR.
    let detector: BarcodeDetectorLike | null = null;
    const BarcodeDetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;
    if (BarcodeDetectorCtor) {
      try {
        detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
      } catch {
        detector = null;
      }
    }

    setPhase("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (sessionId !== scanSessionRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;

      const videoEl = videoRef.current;
      if (!videoEl) {
        stopCamera();
        return;
      }
      videoEl.srcObject = stream;
      await videoEl.play();
      if (sessionId !== scanSessionRef.current) {
        return;
      }

      if (detector) {
        setPhase("scanning");
        const activeDetector = detector;
        const scanLoop = async () => {
          if (
            sessionId !== scanSessionRef.current ||
            !streamRef.current ||
            !videoRef.current ||
            handlingRef.current
          ) {
            return;
          }
          try {
            if (videoRef.current.readyState >= 2) {
              const barcodes = await activeDetector.detect(videoRef.current);
              if (sessionId !== scanSessionRef.current) {
                return;
              }
              for (const bc of barcodes) {
                if (bc.rawValue && (await handleDecodedValue(bc.rawValue))) {
                  return;
                }
              }
            }
          } catch {
            // ignore transient frame decode errors
          }
          if (sessionId !== scanSessionRef.current) {
            return;
          }
          rafRef.current = window.requestAnimationFrame(() => {
            void scanLoop();
          });
        };

        rafRef.current = window.requestAnimationFrame(() => {
          void scanLoop();
        });
        return;
      }

      // Lazy-load jsQR only when BarcodeDetector is unavailable (e.g., iOS Safari / Firefox).
      let jsQr = jsQrRef.current;
      if (!jsQr) {
        try {
          const mod = await import("jsqr");
          jsQr =
            typeof mod.default === "function"
              ? mod.default
              : (mod as unknown as JsQrFn);
          jsQrRef.current = jsQr;
        } catch {
          if (sessionId !== scanSessionRef.current) return;
          stopCamera();
          setPhase("unsupported");
          return;
        }
      }
      if (sessionId !== scanSessionRef.current) {
        return;
      }

      if (!canvasRef.current) {
        canvasRef.current = document.createElement("canvas");
      }
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        stopCamera();
        setPhase("unsupported");
        return;
      }

      setPhase("scanning");
      const activeJsQr = jsQr;

      const scanWithJsQr = async () => {
        if (
          sessionId !== scanSessionRef.current ||
          !streamRef.current ||
          !videoRef.current ||
          handlingRef.current
        ) {
          return;
        }
        try {
          const video = videoRef.current;
          if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
            const targetW = Math.min(video.videoWidth, JSQR_MAX_WIDTH);
            const targetH = Math.max(
              1,
              Math.round(video.videoHeight * (targetW / video.videoWidth))
            );
            if (canvas.width !== targetW || canvas.height !== targetH) {
              canvas.width = targetW;
              canvas.height = targetH;
            }
            ctx.drawImage(video, 0, 0, targetW, targetH);
            const imageData = ctx.getImageData(0, 0, targetW, targetH);
            const code = activeJsQr(imageData.data, targetW, targetH, {
              inversionAttempts: "dontInvert",
            });
            if (code?.data && (await handleDecodedValue(code.data))) {
              return;
            }
          }
        } catch {
          // ignore transient frame decode errors
        }
        if (sessionId !== scanSessionRef.current) {
          return;
        }
        timeoutRef.current = window.setTimeout(() => {
          void scanWithJsQr();
        }, JSQR_SCAN_INTERVAL_MS);
      };

      timeoutRef.current = window.setTimeout(() => {
        void scanWithJsQr();
      }, JSQR_SCAN_INTERVAL_MS);
    } catch (err: unknown) {
      if (sessionId !== scanSessionRef.current) {
        return;
      }
      stopCamera();
      const name =
        typeof err === "object" && err !== null && "name" in err
          ? String((err as { name?: string }).name)
          : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setPhase("permission_denied");
      } else {
        setPhase("error");
        setErrorMsg(
          isHi
            ? "Camera start nahi ho saka. Phone camera se poster QR scan karke number se check-in kar sakte hain."
            : "Could not start the camera. You can still scan the poster QR using your phone camera."
        );
      }
    }
  }, [handleDecodedValue, isHi, stopCamera]);

  useEffect(() => {
    startScannerRef.current = startScanner;
  }, [startScanner]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    void startScannerRef.current();
    return () => {
      stopCamera();
    };
  }, [open, stopCamera]);

  function handleDemoSimulate() {
    const state = loadState();
    const demoJoin = state.settings.joinCode || DEMO_JOIN_CODE;
    const demoCode =
      state.settings.attendanceCode || getDemoStaticAttendanceCode(demoJoin);
    void submitAttendance(demoJoin, demoCode);
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title={isHi ? "Attendance QR scan karein" : "Scan Attendance QR"}
      subtitle={
        isHi
          ? `${libraryName} ka static QR poster scan karein — number daalne ki zarurat nahi.`
          : `Scan ${libraryName}'s QR poster — no phone number needed.`
      }
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-4">
        {/* Live Camera View */}
        {(phase === "starting" || phase === "scanning") && (
          <div className="space-y-2.5">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#D6CFC2] bg-[#1C1917]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {/* Simple corner frame */}
              <div
                className="pointer-events-none absolute inset-10 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
                aria-hidden="true"
              />
              {phase === "starting" && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#1C1917]/60 text-xs font-medium text-white">
                  {isHi ? "Camera khul raha hai..." : "Opening camera..."}
                </div>
              )}
            </div>
            <p className="text-center text-xs text-[#57534E]">
              {isHi
                ? "Library ka Attendance QR code frame ke andar rakhein."
                : "Hold the library Attendance QR code inside the frame."}
            </p>
          </div>
        )}

        {/* Submitting */}
        {phase === "submitting" && (
          <div className="rounded-2xl border border-[#CCE3DF] bg-[#EEF6F4] p-6 text-center">
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
            <p className="mt-3 text-xs font-semibold text-[#115E59]">
              {isHi ? "Attendance mark ho rahi hai..." : "Recording attendance..."}
            </p>
          </div>
        )}

        {/* Success */}
        {phase === "success" && result && (
          <div className="space-y-3 rounded-2xl border border-emerald-200 bg-[#EFFAF5] p-5 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white">
              <IconCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-bold text-[#065F46]">
                {result.deduplicated
                  ? result.action === "check_in"
                    ? isHi
                      ? "Abhi-abhi check-in hua hai"
                      : "Just checked in"
                    : isHi
                    ? "Abhi-abhi check-out hua hai"
                    : "Just checked out"
                  : result.action === "check_in"
                  ? isHi
                    ? "Check-In ho gaya!"
                    : "Checked In!"
                  : isHi
                  ? "Check-Out ho gaya!"
                  : "Checked Out!"}
              </p>
              <p className="mt-1 text-xs text-[#047857]">
                {result.deduplicated
                  ? result.action === "check_in"
                    ? isHi
                      ? "Thodi der (1 min) baad check-out karein."
                      : "Please wait a moment (1 min) before checking out."
                    : isHi
                    ? "Thodi der (1 min) baad dobara check-in karein."
                    : "Please wait a moment (1 min) before checking in again."
                  : result.action === "check_in" && result.checkIn
                  ? `${isHi ? "Samay" : "Time"}: ${formatTimeIST(result.checkIn)}`
                  : result.checkOut
                  ? `${isHi ? "Check-Out samay" : "Checked out at"}: ${formatTimeIST(
                      result.checkOut
                    )}`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] w-full rounded-xl bg-teal-700 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {isHi ? "Done" : "Done"}
            </button>
          </div>
        )}

        {/* Camera Permission Denied */}
        {phase === "permission_denied" && (
          <div className="space-y-3 rounded-2xl border border-[#F3DFB6] bg-[#FEF6E4] p-4 text-xs text-[#78350F]">
            <div className="flex items-start gap-2.5">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <div>
                <p className="font-semibold">
                  {isHi
                    ? "Camera permission nahi mili"
                    : "Camera permission denied"}
                </p>
                <p className="mt-1 leading-relaxed text-[#92400E]">
                  {isHi
                    ? "Koi baat nahi — purana tareeka bhi chalega: phone ke normal Camera app se library ka QR poster scan karein aur apna mobile number daal kar check-in/out karein."
                    : "No problem — you can use the regular way: scan the library QR poster with your phone's Camera app and check in/out using your mobile number."}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void startScanner()}
                className="min-h-[38px] flex-1 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-[#78350F]"
              >
                {isHi ? "Dobara try karein" : "Try again"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] flex-1 rounded-xl bg-teal-700 text-xs font-semibold text-white"
              >
                {isHi ? "Theek hai" : "Close"}
              </button>
            </div>
          </div>
        )}

        {/* Camera API unavailable / scanner fallback unavailable */}
        {phase === "unsupported" && (
          <div className="space-y-3 rounded-2xl border border-[#E7E2D9] bg-[#FAF7F2] p-4 text-xs text-[#44403C]">
            <div className="flex items-start gap-2.5">
              <IconQrCode className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div>
                <p className="font-semibold text-[#1C1917]">
                  {isHi
                    ? "Is browser me built-in QR scanner available nahi hai"
                    : "Built-in QR scanner is not supported in this browser"}
                </p>
                <p className="mt-1 leading-relaxed text-[#57534E]">
                  {isHi
                    ? "Phone ke normal Camera app (ya Google Lens) se library ka Attendance QR poster scan karein — usse seedha check-in/out page khul jayega."
                    : "Use your phone's Camera app (or Google Lens) to scan the library's Attendance QR poster directly."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] w-full rounded-xl bg-teal-700 text-xs font-semibold text-white"
            >
              {isHi ? "Samajh gaya" : "Got it"}
            </button>
          </div>
        )}

        {/* Wrong library / Invalid QR / Generic error */}
        {phase === "error" && (
          <div className="space-y-3 rounded-2xl border border-rose-200 bg-[#FDF0F2] p-4 text-xs text-[#881337]">
            <div className="flex items-start gap-2.5">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <div>
                <p className="font-semibold">
                  {isHi ? "QR scan nahi ho saka" : "Could not scan QR"}
                </p>
                <p className="mt-1 leading-relaxed">{errorMsg}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void startScanner()}
                className="min-h-[38px] flex-1 rounded-xl border border-rose-200 bg-white text-xs font-semibold text-[#881337]"
              >
                {isHi ? "Dobara scan karein" : "Scan again"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] flex-1 rounded-xl bg-teal-700 text-xs font-semibold text-white"
              >
                {isHi ? "Band karein" : "Close"}
              </button>
            </div>
          </div>
        )}

        {/* Demo shortcut for testing on desktop/iOS */}
        {isDemo && phase !== "success" && phase !== "submitting" && (
          <div className="border-t border-[#E7E2D9] pt-3">
            <button
              type="button"
              onClick={handleDemoSimulate}
              className="min-h-[38px] w-full rounded-xl border border-dashed border-[#CCE3DF] bg-[#EEF6F4] px-3 text-[11px] font-semibold text-[#115E59] transition hover:bg-[#dcece9]"
            >
              {isHi
                ? "Demo: Attendance QR scan simulate karein"
                : "Demo: Simulate Attendance QR scan"}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
