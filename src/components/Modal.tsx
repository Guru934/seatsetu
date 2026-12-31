"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { IconX } from "./Icons";
import { useLanguage } from "./LanguageProvider";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
  backdropClassName?: string;
  hideCloseButton?: boolean;
}

const modalStack: number[] = [];
let nextModalId = 1;

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-lg",
  zIndexClass = "z-50",
  backdropClassName = "bg-[#1C1917]/45 backdrop-blur-[1px]",
  hideCloseButton = false,
}: ModalProps) {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = nextModalId++;
    modalStack.push(id);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modalStack[modalStack.length - 1] === id) {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const idx = modalStack.indexOf(id);
      if (idx !== -1) modalStack.splice(idx, 1);
      if (modalStack.length === 0) {
        document.body.style.overflow = prevOverflow || "";
      }
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end justify-center ${backdropClassName} p-0 sm:items-center sm:p-4`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`relative max-h-[92dvh] w-full ${maxWidthClass} overflow-y-auto rounded-t-2xl border border-[#E7E2D9] bg-white shadow-xl sm:rounded-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab indicator */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[#D6CFC2]" />
        </div>

        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#E7E2D9] bg-white/95 px-5 py-3.5 backdrop-blur-xs sm:py-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold tracking-tight text-[#1C1917] sm:text-lg">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#57534E] sm:text-sm">
                {subtitle}
              </p>
            )}
          </div>
          {!hideCloseButton && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#57534E] transition hover:bg-[#F4EFE6] hover:text-[#1C1917]"
              aria-label={t.common.closeModal}
            >
              <IconX className="h-5 w-5" />
            </button>
          )}
        </div>
        <div
          className="p-5 sm:p-6"
          style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
