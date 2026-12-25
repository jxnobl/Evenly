"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./controls";
import { Sheet } from "./sheet";

type ToastTone = "success" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ConfirmOptions {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
}

interface FeedbackApi {
  toast: (message: string, tone?: ToastTone) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackApi | null>(null);

export function useFeedback(): FeedbackApi {
  const api = useContext(FeedbackContext);
  if (!api) throw new Error("useFeedback must be used inside <FeedbackProvider>");
  return api;
}

const toneIcon = {
  success: <CheckCircle2 className="size-[18px] text-credit-soft" aria-hidden />,
  error: <AlertCircle className="size-[18px] text-debit-soft" aria-hidden />,
  info: <Info className="size-[18px] text-brand-300" aria-hidden />,
};

/** Toasts and confirm dialogs, in place of the browser's alert() and confirm(). */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const nextId = useRef(0);

  const toast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = ++nextId.current;
    setToasts((list) => [...list.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), tone === "error" ? 6000 : 3200);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    resolver.current?.(false);
    setPending(options);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setPending(null);
  };

  const api = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={api}>
      {children}

      <Sheet open={pending !== null} onClose={() => settle(false)} title={pending?.title ?? ""} size="sm">
        {pending?.message && <div className="text-[14px] leading-relaxed text-ink-muted">{pending.message}</div>}
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => settle(false)}>
            Cancel
          </Button>
          <Button variant={pending?.destructive ? "danger" : "primary"} onClick={() => settle(true)} data-autofocus>
            {pending?.confirmLabel ?? "Confirm"}
          </Button>
        </div>
      </Sheet>

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[max(6.5rem,calc(env(safe-area-inset-bottom)+6rem))] z-[70] flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-2xl bg-[#14162a]/92 px-4 py-3 text-[14px] font-medium text-white shadow-[0_16px_40px_-12px_rgba(0,0,0,0.5)] ring-1 ring-white/10 backdrop-blur-xl animate-toast-in"
            )}
          >
            <span className="mt-px">{toneIcon[t.tone]}</span>
            <span className="leading-snug">{t.message}</span>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}
