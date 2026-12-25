"use client";

import { forwardRef, useId } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatPeso } from "@/lib/money";

/* ------------------------------------------------------------------ Button */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_8px_20px_-8px_rgba(94,106,210,0.8)] hover:brightness-110 disabled:opacity-50 disabled:hover:brightness-100",
  secondary: "glass text-ink hover:bg-white/80 dark:hover:bg-white/[0.08]",
  ghost: "text-ink-muted hover:text-ink hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
  danger: "bg-debit text-white hover:brightness-110 disabled:opacity-50",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[13px] rounded-xl gap-1.5",
  md: "h-11 px-4 text-sm rounded-xl gap-2",
  lg: "h-[52px] px-5 text-[15px] rounded-2xl gap-2",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, block, className, children, disabled, type = "button", ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-semibold tracking-[-0.01em] whitespace-nowrap transition-[background-color,transform,box-shadow,color] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
        buttonVariants[variant],
        buttonSizes[size],
        block && "w-full",
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : children}
    </button>
  );
});

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: "default" | "danger";
}

export function IconButton({ label, tone = "default", className, children, type = "button", ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition active:scale-95 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-40",
        tone === "danger"
          ? "text-debit hover:bg-debit/10"
          : "text-ink-muted hover:text-ink hover:bg-black/[0.05] dark:hover:bg-white/[0.07]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------- Field */

interface FieldProps {
  label: string;
  hint?: React.ReactNode;
  error?: string | null;
  children: (id: string) => React.ReactNode;
  action?: React.ReactNode;
}

export function Field({ label, hint, error, children, action }: FieldProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-ink-muted">
          {label}
        </label>
        {action}
      </div>
      {children(id)}
      {error ? (
        <p className="text-[12px] text-debit">{error}</p>
      ) : hint ? (
        <p className="text-[12px] text-ink-faint">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "field w-full h-12 rounded-xl px-3.5 text-base text-ink placeholder:text-ink-faint outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:opacity-60";

export const TextInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className, ...props }, ref) {
    return <input ref={ref} className={cn(inputClass, className)} {...props} />;
  }
);

/** Big peso amount entry. */
export const AmountInput = forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">>(
  function AmountInput({ className, ...props }, ref) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint">₱</span>
        <input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          className={cn(inputClass, "pl-8 tabular-nums font-medium", className)}
          {...props}
        />
      </div>
    );
  }
);

/* --------------------------------------------------------------- Segmented */

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: React.ReactNode }[];
  label: string;
}

export function Segmented<T extends string>({ value, onChange, options, label }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="field grid auto-cols-fr grid-flow-col gap-1 rounded-xl p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition",
              active
                ? "bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08),0_2px_8px_-2px_rgba(0,0,0,0.08)] dark:bg-white/[0.12]"
                : "text-ink-muted hover:text-ink"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Avatar */

const avatarTones = [
  "bg-[#5e6ad2] text-white",
  "bg-[#0f9f6e] text-white",
  "bg-[#d97757] text-white",
  "bg-[#8b5cf6] text-white",
  "bg-[#0ea5b7] text-white",
  "bg-[#c2417a] text-white",
  "bg-[#b58a1b] text-white",
  "bg-[#4b7bd8] text-white",
];

// Members get colours by their position in the tab, so no two clash.
const memberTones = new Map<string, number>();
export function registerMemberTones(ids: string[]) {
  ids.forEach((id, index) => memberTones.set(id, index));
}

function toneFor(seed: string, tone?: number) {
  const index = tone ?? memberTones.get(seed);
  if (index !== undefined) return avatarTones[index % avatarTones.length];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return avatarTones[Math.abs(hash) % avatarTones.length];
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  name,
  seed,
  size = "md",
  tone,
  className,
}: {
  name: string;
  seed?: string;
  tone?: number;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    xs: "size-6 text-[10px]",
    sm: "size-8 text-[11px]",
    md: "size-10 text-[13px]",
    lg: "size-12 text-sm",
  };
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight ring-2 ring-[var(--page)]",
        toneFor(seed ?? name, tone),
        sizes[size],
        className
      )}
    >
      {initials(name)}
    </span>
  );
}

/* --------------------------------------------------------------- MemberPick */

/** A row of tappable member chips: one choice (payer) or several (who shares). */
export function MemberPicker({
  members,
  selected,
  onToggle,
  trailing,
}: {
  members: { id: string; name: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  trailing?: (id: string) => React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {members.map((m) => {
        const active = selected.includes(m.id);
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(m.id)}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border pl-1 pr-3.5 text-[13px] font-medium transition active:scale-[0.97]",
              active
                ? "border-brand-500/60 bg-brand-500/12 text-ink dark:bg-brand-500/20"
                : "field text-ink-muted hover:text-ink"
            )}
          >
            <Avatar name={m.name} seed={m.id} size="sm" className="ring-0" />
            <span className="max-w-[9rem] truncate">{m.name}</span>
            {trailing?.(m.id)}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Money */

/** ₱1,662.00 with the centavos set back, so the pesos read first. */
export function Money({
  value,
  sign,
  className,
  centsClassName = "opacity-50",
}: {
  value: number;
  sign?: "+" | "−";
  className?: string;
  centsClassName?: string;
}) {
  const text = formatPeso(Math.abs(value));
  const dot = text.lastIndexOf(".");
  return (
    <span className={cn("tabular-nums", className)}>
      {sign}
      {text.slice(0, dot)}
      <span className={centsClassName}>{text.slice(dot)}</span>
    </span>
  );
}

/* ------------------------------------------------------------------- Card */

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("glass rounded-3xl", className)} {...props}>
      {children}
    </div>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      {action}
    </div>
  );
}
