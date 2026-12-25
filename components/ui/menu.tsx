"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export interface MenuItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
  tone?: "default" | "danger";
}

/** A small drop-down menu anchored to its trigger. Closes on outside tap or Escape. */
export function Menu({ trigger, items, label }: { trigger: React.ReactNode; items: MenuItem[]; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-black/[0.05] hover:text-ink active:scale-95 dark:hover:bg-white/[0.07]"
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          className="glass-strong absolute right-0 top-12 z-40 w-56 overflow-hidden rounded-2xl p-1.5 animate-rise-in"
        >
          {items.map(({ label: itemLabel, icon: Icon, onSelect, tone }) => (
            <button
              key={itemLabel}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSelect();
              }}
              className={cn(
                "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-medium transition",
                tone === "danger"
                  ? "text-debit hover:bg-debit/10 dark:text-debit-soft"
                  : "text-ink hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
              )}
            >
              <Icon className="size-[18px] opacity-80" />
              {itemLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
