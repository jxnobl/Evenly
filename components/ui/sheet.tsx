"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconButton } from "./controls";

let openSheets = 0;

/** Locks page scroll while any sheet is open. */
function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    openSheets++;
    document.documentElement.style.overflow = "hidden";
    return () => {
      openSheets--;
      if (openSheets === 0) document.documentElement.style.overflow = "";
    };
  }, [active]);
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "md" | "sm";
}

/**
 * A bottom sheet on phones and a centred dialog on wider screens.
 * Closes on Escape and on a tap outside; focus moves into it when it opens.
 */
export function Sheet({ open, onClose, title, description, children, footer, size = "md" }: SheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel;
    first?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-[#05060c]/45 backdrop-blur-[3px] animate-fade-in dark:bg-black/60"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "glass-strong relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] outline-none animate-sheet-up sm:rounded-[28px]",
          size === "sm" ? "sm:max-w-sm" : "sm:max-w-md"
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-black/15 sm:hidden dark:bg-white/20" aria-hidden />
        <header className="flex items-start justify-between gap-3 px-6 pb-2 pt-4 sm:pt-6">
          <div className="min-w-0 space-y-1">
            <h2 id={titleId} className="text-lg font-semibold tracking-[-0.02em] text-ink">
              {title}
            </h2>
            {description && <p className="text-[13px] leading-relaxed text-ink-muted">{description}</p>}
          </div>
          <IconButton label="Close" onClick={onClose} className="-mr-2 -mt-1">
            <X className="size-5" />
          </IconButton>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-2">{children}</div>
        {footer && (
          <footer className="border-t hairline px-6 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
