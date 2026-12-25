"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  Ellipsis,
  HandCoins,
  Link2,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Trash2,
  UserPlus,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { Settlement } from "@/lib/algorithm";
import type { FundSummary, TabEntry, TabMember, TabPayment } from "@/lib/tab-data";
import { isContribution } from "@/lib/tab-data";
import { formatPeso, roundMoney } from "@/lib/money";
import { cn } from "@/lib/cn";
import { Avatar, Button, Card, IconButton, Money, SectionHeader } from "@/components/ui/controls";
import { Menu } from "@/components/ui/menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { categoryFor } from "@/components/tab/category";

type NameOf = (id: string) => string;

/* ------------------------------------------------------------------ Header */

function subscribeScroll(callback: () => void) {
  window.addEventListener("scroll", callback, { passive: true });
  return () => window.removeEventListener("scroll", callback);
}

/** True once the page has scrolled past the big title. */
function useScrolledPast(offset: number) {
  return useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > offset,
    () => false,
  );
}

function listNames(names: string[]) {
  if (names.length <= 2) return names.join(" and ");
  return `${names.length} people`;
}

export function TabHeader({
  title,
  members,
  onMembers,
  onShare,
  onRename,
  onDelete,
  onAddExpense,
  onMore,
}: {
  title: string;
  members: TabMember[];
  onMembers: () => void;
  onShare: () => void;
  onRename: () => void;
  onDelete: () => void;
  onAddExpense: () => void;
  onMore: () => void;
}) {
  const scrolled = useScrolledPast(64);

  return (
    <>
      <header className="sticky top-0 z-30 -mx-5 px-5 pt-[env(safe-area-inset-top)] lg:-mx-8 lg:px-8">
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 -z-10 border-b border-[var(--hairline)] bg-[var(--page)]/75 backdrop-blur-xl backdrop-saturate-150 transition-opacity duration-300",
            scrolled ? "opacity-100" : "opacity-0",
          )}
        />
        <div className="flex h-14 items-center gap-1">
          <Link
            href="/"
            aria-label="All tabs"
            className="-ml-2 inline-flex size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-black/[0.05] hover:text-ink dark:hover:bg-white/[0.07]"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <p
            aria-hidden={!scrolled}
            className={cn(
              "min-w-0 flex-1 truncate px-1 text-[15px] font-semibold tracking-[-0.01em] text-ink transition duration-300",
              scrolled ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1 opacity-0",
            )}
          >
            {title}
          </p>
          <div className="mr-1 hidden items-center gap-2 lg:flex">
            <Button size="sm" variant="secondary" onClick={onMore}>
              More
            </Button>
            <Button size="sm" onClick={onAddExpense}>
              <Plus className="size-4" /> Add expense
            </Button>
          </div>
          <IconButton label="Invite people" onClick={onShare}>
            <UserPlus className="size-[18px]" />
          </IconButton>
          <ThemeToggle />
          <Menu
            label="Tab options"
            trigger={<Ellipsis className="size-5" />}
            items={[
              { label: "Share invite link", icon: Link2, onSelect: onShare },
              { label: "Rename tab", icon: Pencil, onSelect: onRename },
              { label: "People", icon: UsersRound, onSelect: onMembers },
              { label: "Delete tab", icon: Trash2, onSelect: onDelete, tone: "danger" },
            ]}
          />
        </div>
      </header>

      <div className="pb-6 pt-3 animate-rise-in lg:pb-8 lg:pt-6">
        <h1 className="text-balance break-words text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink lg:text-[40px]">
          {title}
        </h1>
        <button
          type="button"
          onClick={onMembers}
          aria-label={`${members.length} people. Manage people`}
          className="group chip mt-3.5 inline-flex h-9 items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 transition hover:bg-black/[0.07] dark:hover:bg-white/[0.09]"
        >
          <span className="flex -space-x-1.5">
            {members.slice(0, 4).map((m) => (
              <Avatar key={m.id} name={m.name} seed={m.id} size="xs" className="size-7 text-[10px]" />
            ))}
          </span>
          <span className="text-[13px] font-medium text-ink-muted group-hover:text-ink">{members.length} people</span>
          <ChevronRight className="-ml-1 size-4 text-ink-faint" aria-hidden />
        </button>
      </div>
    </>
  );
}

/* ------------------------------------------------------------- Your balance */

const heroGhost =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3.5 text-[13px] font-semibold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/20 active:scale-[0.98]";
const heroSolid =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-brand-700 shadow-[0_8px_20px_-8px_rgba(10,12,40,0.6)] transition hover:bg-white/90 active:scale-[0.98]";

export function BalanceHero({
  members,
  meId,
  balance,
  settlements,
  nameOf,
  totalSpent,
  myShare,
  entryCount,
  onClaim,
  onSwitch,
  onPaymentDetails,
  onSettle,
}: {
  members: TabMember[];
  meId: string | null;
  balance: number;
  settlements: Settlement[];
  nameOf: NameOf;
  totalSpent: number;
  myShare: number;
  entryCount: number;
  onClaim: (id: string) => void;
  onSwitch: () => void;
  onPaymentDetails: () => void;
  onSettle: (s: Settlement) => void;
}) {
  const me = members.find((m) => m.id === meId);

  if (!me) {
    return (
      <section className="surface-hero relative overflow-hidden rounded-[28px] p-5 sm:p-6 animate-rise-in">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/60">Welcome</p>
        <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.025em]">Which one are you?</p>
        <p className="mt-1 text-[13px] leading-relaxed text-white/70">
          Pick your name to see what you owe. It&apos;s remembered on this device only.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onClaim(m.id)}
              className="flex h-10 items-center gap-2 rounded-full bg-white/12 pl-1 pr-3.5 text-[13px] font-semibold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/22 active:scale-[0.97]"
            >
              <Avatar name={m.name} seed={m.id} size="sm" className="ring-2 ring-white/30" />
              {m.name}
            </button>
          ))}
        </div>
      </section>
    );
  }

  const square = Math.abs(balance) < 0.01;
  const owed = balance > 0;
  const missingDetails = !me.account_number && !me.qr_image_url;
  const myDebts = settlements.filter((s) => s.debtorId === me.id);
  const myCredits = settlements.filter((s) => s.creditorId === me.id);

  const detail = square
    ? "Nothing to pay or collect right now."
    : owed
      ? `From ${listNames(myCredits.map((s) => nameOf(s.debtorId)))}`
      : `To ${listNames(myDebts.map((s) => nameOf(s.creditorId)))}`;

  const stats = [
    { label: "Group spend", value: <Money value={totalSpent} centsClassName="text-white/45" /> },
    { label: "Your share", value: <Money value={myShare} centsClassName="text-white/45" /> },
    { label: "Entries", value: <span className="tabular-nums">{entryCount}</span> },
  ];

  return (
    <section className="surface-hero relative overflow-hidden rounded-[28px] p-5 sm:p-6 animate-rise-in">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={me.name} seed={me.id} size="sm" className="bg-white text-brand-700 ring-2 ring-white/25" />
          <span className="min-w-0">
            <span className="block text-[11px] font-medium uppercase tracking-[0.08em] text-white/55">Viewing as</span>
            <span className="block truncate text-[14px] font-semibold leading-tight">{me.name}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onSwitch}
          className="h-8 shrink-0 rounded-full bg-white/10 px-3 text-[12px] font-semibold text-white/85 ring-1 ring-inset ring-white/12 transition hover:bg-white/18"
        >
          Not you?
        </button>
      </div>

      <div className="mt-7">
        <span
          className={cn(
            "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold",
            square
              ? "bg-white/14 text-white"
              : owed
                ? "bg-emerald-300/20 text-emerald-50"
                : "bg-rose-300/22 text-rose-50",
          )}
        >
          <span
            aria-hidden
            className={cn("size-1.5 rounded-full", square ? "bg-white/80" : owed ? "bg-emerald-300" : "bg-rose-300")}
          />
          {square ? "All square" : owed ? "You're owed" : "You owe"}
        </span>
        <p className="mt-2.5 text-[46px] font-semibold leading-none tracking-[-0.045em] sm:text-[52px]">
          <Money value={balance} centsClassName="text-[0.6em] tracking-[-0.02em] text-white/50" />
        </p>
        <p className="mt-2.5 truncate text-[14px] text-white/72">{detail}</p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {!square && !owed && myDebts[0] && (
          <button type="button" onClick={() => onSettle(myDebts[0])} className={heroSolid}>
            Settle up <ArrowRight className="size-4" />
          </button>
        )}
        <button type="button" onClick={onPaymentDetails} className={owed && missingDetails ? heroSolid : heroGhost}>
          <Wallet className="size-4" /> {missingDetails ? "Add payment info" : "Payment info"}
        </button>
      </div>

      <dl className="mt-6 grid grid-cols-3 rounded-2xl bg-black/12 py-3 ring-1 ring-inset ring-white/10">
        {stats.map((s, i) => (
          <div key={s.label} className={cn("min-w-0 px-3.5", i > 0 && "border-l border-white/12")}>
            <dt className="truncate text-[11px] font-medium text-white/55">{s.label}</dt>
            <dd className="mt-0.5 truncate text-[15px] font-semibold tracking-[-0.01em]">{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------------------------------------------------------------- Settle up */

export function SettleUpCard({
  settlements,
  meId,
  nameOf,
  onSettle,
}: {
  settlements: Settlement[];
  meId: string | null;
  nameOf: NameOf;
  onSettle: (s: Settlement) => void;
}) {
  // Your own transfers first.
  const ordered = [...settlements].sort(
    (a, b) =>
      Number(b.debtorId === meId || b.creditorId === meId) - Number(a.debtorId === meId || a.creditorId === meId),
  );

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Settle up"
        action={
          settlements.length > 0 ? (
            <span className="text-[13px] tabular-nums text-ink-faint">
              {settlements.length} {settlements.length === 1 ? "transfer" : "transfers"}
            </span>
          ) : null
        }
      />
      <Card className="overflow-hidden">
        {ordered.length === 0 ? (
          <div className="flex items-center gap-3.5 px-5 py-5">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-credit/12 text-credit dark:text-credit-soft">
              <CircleCheck className="size-5" />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-ink">Everyone&apos;s square</p>
              <p className="text-[13px] text-ink-muted">No one owes anything right now.</p>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--hairline)]">
            {ordered.map((s) => {
              const youPay = s.debtorId === meId;
              const youGet = s.creditorId === meId;
              return (
                <li
                  key={`${s.debtorId}-${s.creditorId}`}
                  className={cn(
                    "flex items-center gap-3.5 px-4 py-3.5",
                    (youPay || youGet) && "bg-brand-500/[0.045] dark:bg-brand-500/[0.07]",
                  )}
                >
                  <span className="flex shrink-0 items-center">
                    <Avatar name={nameOf(s.debtorId)} seed={s.debtorId} size="md" className="ring-0" />
                    <span className="relative z-10 -mx-1.5 flex size-5 items-center justify-center rounded-full bg-[var(--page)] text-ink-muted ring-1 ring-[var(--hairline)]">
                      <ArrowRight className="size-3" aria-hidden />
                    </span>
                    <Avatar name={nameOf(s.creditorId)} seed={s.creditorId} size="md" className="ring-0" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-ink-muted">
                      <span className="font-medium text-ink">{youPay ? "You" : nameOf(s.debtorId)}</span>
                      {youPay ? " pay " : " pays "}
                      <span className="font-medium text-ink">{youGet ? "you" : nameOf(s.creditorId)}</span>
                    </span>
                    <Money
                      value={s.amount}
                      className={cn(
                        "block text-[17px] font-semibold tracking-[-0.02em]",
                        youPay
                          ? "text-debit dark:text-debit-soft"
                          : youGet
                            ? "text-credit dark:text-credit-soft"
                            : "text-ink",
                      )}
                    />
                  </span>
                  <Button variant={youPay ? "primary" : "secondary"} size="sm" onClick={() => onSettle(s)}>
                    Settle
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}

/* --------------------------------------------------------------- Group fund */

export function FundCard({
  holder,
  fund,
  onSetUp,
  onContribute,
  onManage,
}: {
  holder: TabMember | null;
  fund: FundSummary;
  onSetUp: () => void;
  onContribute: () => void;
  onManage: () => void;
}) {
  if (!holder) {
    return (
      <Card className="flex items-center gap-3.5 p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-[0_6px_16px_-6px_rgba(249,115,22,0.6)]">
          <PiggyBank className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">Group fund</span>
          <span className="block text-[13px] leading-snug text-ink-muted">
            Collect ambag upfront, then spend from it.
          </span>
        </span>
        <Button variant="secondary" size="sm" onClick={onSetUp}>
          Set up
        </Button>
      </Card>
    );
  }

  const short = fund.balance < -0.005;
  const inflow = roundMoney(fund.collected + fund.income);
  const outflow = fund.spent + fund.returned;
  const used = inflow > 0 ? Math.min(100, (outflow / inflow) * 100) : outflow > 0 ? 100 : 0;
  const stats = [
    { label: "Collected", value: fund.collected },
    ...(fund.income > 0 ? [{ label: "Income", value: fund.income }] : []),
    { label: "Spent", value: fund.spent },
    { label: "Returned", value: fund.returned },
  ];

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Group fund"
        action={
          <button
            type="button"
            onClick={onManage}
            className="text-[13px] font-medium text-brand-600 dark:text-brand-300"
          >
            Manage
          </button>
        }
      />
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink-muted">{short ? "Fund is short by" : "Left in fund"}</p>
            <Money
              value={fund.balance}
              className={cn(
                "mt-1 block text-[32px] font-semibold leading-none tracking-[-0.04em]",
                short ? "text-debit dark:text-debit-soft" : "text-ink",
              )}
              centsClassName="text-[0.6em] opacity-45"
            />
            <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
              <Avatar name={holder.name} seed={holder.id} size="xs" className="ring-0" />
              Held by <span className="truncate font-medium text-ink">{holder.name}</span>
            </p>
          </div>
          <Button size="sm" onClick={onContribute}>
            <Plus className="size-4" /> Add ambag
          </Button>
        </div>

        <div className="mt-5">
          <div className="chip h-2 overflow-hidden rounded-full" role="presentation">
            <div
              className={cn(
                "h-full rounded-full bg-gradient-to-r transition-[width] duration-500",
                short
                  ? "from-debit-soft to-debit"
                  : used > 85
                    ? "from-amber-300 to-orange-500"
                    : "from-brand-400 to-brand-600",
              )}
              style={{ width: `${used}%` }}
            />
          </div>
          <p className="mt-1.5 flex justify-between text-[12px] tabular-nums text-ink-faint">
            <span>{Math.round(used)}% used</span>
            <span>of {formatPeso(inflow)} in</span>
          </p>
        </div>

        <dl
          className={cn("mt-4 grid gap-2 border-t hairline pt-4", stats.length === 4 ? "grid-cols-4" : "grid-cols-3")}
        >
          {stats.map((s) => (
            <div key={s.label} className="min-w-0">
              <dt className="text-[12px] text-ink-faint">{s.label}</dt>
              <dd className="mt-0.5 truncate text-[14px] font-semibold text-ink">
                <Money value={s.value} />
              </dd>
            </div>
          ))}
        </dl>
        {short && (
          <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">
            {holder.name} has paid out more than was put in. The balances under Settle up already account for it.
          </p>
        )}
      </Card>
    </section>
  );
}

/* ----------------------------------------------------------------- Activity */

type ActivityItem =
  { type: "entry"; at: string; entry: TabEntry } | { type: "payment"; at: string; payment: TabPayment };

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

export function Activity({
  entries,
  payments,
  meId,
  holderId,
  nameOf,
  limit,
  onShowAll,
  onOpenEntry,
  onOpenPayment,
  onAddExpense,
}: {
  entries: TabEntry[];
  payments: TabPayment[];
  meId: string | null;
  holderId: string | null;
  nameOf: NameOf;
  limit: number;
  onShowAll: () => void;
  onOpenEntry: (entry: TabEntry) => void;
  onOpenPayment: (payment: TabPayment) => void;
  onAddExpense: () => void;
}) {
  const items: ActivityItem[] = [
    ...entries.map((entry) => ({ type: "entry" as const, at: entry.created_at, entry })),
    ...payments.map((payment) => ({ type: "payment" as const, at: payment.created_at, payment })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const visible = items.slice(0, limit);
  const groups: { label: string; items: ActivityItem[]; spent: number }[] = [];
  for (const item of visible) {
    const label = dayLabel(item.at);
    let group = groups.at(-1);
    if (group?.label !== label) {
      group = { label, items: [], spent: 0 };
      groups.push(group);
    }
    group.items.push(item);
    if (item.type === "entry" && !item.entry.is_income) group.spent = roundMoney(group.spent + item.entry.amount);
  }

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Activity"
        action={
          items.length > 0 ? (
            <span className="text-[13px] tabular-nums text-ink-faint">
              {items.length} {items.length === 1 ? "item" : "items"}
            </span>
          ) : null
        }
      />
      {items.length === 0 ? (
        <Card className="px-6 py-12 text-center">
          <span className="relative mx-auto flex size-14 items-center justify-center">
            <span className="absolute inset-0 rotate-6 rounded-2xl bg-brand-500/15 dark:bg-brand-500/25" />
            <span className="glass relative flex size-14 items-center justify-center rounded-2xl text-brand-600 dark:text-brand-200">
              <Receipt className="size-6" />
            </span>
          </span>
          <p className="mt-4 text-[16px] font-semibold text-ink">No expenses yet</p>
          <p className="mx-auto mt-1 max-w-[17rem] text-[13px] leading-relaxed text-ink-muted">
            Add the first one and Evenly works out who owes whom.
          </p>
          <Button size="sm" className="mt-5" onClick={onAddExpense}>
            <Plus className="size-4" /> Add expense
          </Button>
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            {groups.map((group, index) => (
              <div key={group.label} className={cn(index > 0 && "border-t hairline")}>
                <div className="flex items-center justify-between px-4 pb-1 pt-3.5 text-[12px] font-medium text-ink-faint">
                  <span>{group.label}</span>
                  {group.spent > 0 && <span className="tabular-nums">{formatPeso(group.spent)} spent</span>}
                </div>
                <ul className="pb-1.5">
                  {group.items.map((item) =>
                    item.type === "entry" ? (
                      <EntryRow
                        key={item.entry.id}
                        entry={item.entry}
                        meId={meId}
                        holderId={holderId}
                        nameOf={nameOf}
                        onOpen={() => onOpenEntry(item.entry)}
                      />
                    ) : (
                      <PaymentRow
                        key={item.payment.id}
                        payment={item.payment}
                        meId={meId}
                        holderId={holderId}
                        nameOf={nameOf}
                        onOpen={() => onOpenPayment(item.payment)}
                      />
                    ),
                  )}
                </ul>
              </div>
            ))}
          </Card>
          {items.length > visible.length && (
            <Button variant="secondary" block onClick={onShowAll}>
              Show all {items.length}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function RowShell({
  icon,
  tone,
  title,
  subtitle,
  amount,
  amountTone,
  note,
  onOpen,
}: {
  icon: React.ReactNode;
  tone: string;
  title: string;
  subtitle: string;
  amount: React.ReactNode;
  amountTone?: string;
  note?: string;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3.5 px-4 py-2.5 text-left transition hover:bg-black/[0.025] active:bg-black/[0.04] dark:hover:bg-white/[0.03] dark:active:bg-white/[0.05]"
      >
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[14px]", tone)}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium tracking-[-0.01em] text-ink">{title}</span>
          <span className="block truncate text-[13px] text-ink-muted">{subtitle}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={cn("block text-[15px] font-semibold tracking-[-0.01em]", amountTone ?? "text-ink")}>
            {amount}
          </span>
          {note && <span className="block text-[12px] tabular-nums text-ink-faint">{note}</span>}
        </span>
      </button>
    </li>
  );
}

function EntryRow({
  entry,
  meId,
  holderId,
  nameOf,
  onOpen,
}: {
  entry: TabEntry;
  meId: string | null;
  holderId: string | null;
  nameOf: NameOf;
  onOpen: () => void;
}) {
  const fromFund = holderId !== null && entry.payerMemberId === holderId;
  const who = entry.payerMemberId === meId ? "You" : nameOf(entry.payerMemberId);
  const people = `${entry.splits.length} ${entry.splits.length === 1 ? "person" : "people"}`;
  const myShare = meId ? entry.splits.find((s) => s.memberId === meId)?.amountOwed : undefined;

  if (entry.is_income) {
    return (
      <RowShell
        icon={<ArrowDownLeft className="size-[18px]" />}
        tone="bg-credit/12 text-credit dark:text-credit-soft"
        title={entry.title || "Income"}
        subtitle={`${fromFund ? "Into group fund" : `${who} collected`} · ${people}`}
        amount={<Money value={entry.amount} sign="+" />}
        amountTone="text-credit dark:text-credit-soft"
        note={myShare !== undefined ? `yours ${formatPeso(myShare)}` : undefined}
        onOpen={onOpen}
      />
    );
  }
  const { icon: Icon, tone } = categoryFor(entry.title);
  return (
    <RowShell
      icon={<Icon className="size-[18px]" />}
      tone={tone}
      title={entry.title || "Expense"}
      subtitle={`${fromFund ? "From group fund" : `${who} paid`} · ${people}`}
      amount={<Money value={entry.amount} />}
      note={myShare !== undefined ? `your share ${formatPeso(myShare)}` : undefined}
      onOpen={onOpen}
    />
  );
}

function PaymentRow({
  payment,
  meId,
  holderId,
  nameOf,
  onOpen,
}: {
  payment: TabPayment;
  meId: string | null;
  holderId: string | null;
  nameOf: NameOf;
  onOpen: () => void;
}) {
  const from = payment.payer_id === meId ? "You" : nameOf(payment.payer_id);
  const to = payment.receiver_id === meId ? "you" : nameOf(payment.receiver_id);

  if (isContribution(payment, holderId)) {
    return (
      <RowShell
        icon={<HandCoins className="size-[18px]" />}
        tone="bg-amber-500/14 text-amber-700 dark:text-amber-300"
        title={`${from} added to the fund`}
        subtitle={payment.payer_id === payment.receiver_id ? "Own money, as holder" : `Given to ${to}`}
        amount={<Money value={payment.amount} />}
        onOpen={onOpen}
      />
    );
  }
  return (
    <RowShell
      icon={<ArrowUpRight className="size-[18px]" />}
      tone="chip text-ink-muted"
      title={`${from} paid ${to}`}
      subtitle="Settlement"
      amount={<Money value={payment.amount} />}
      amountTone="text-ink-muted"
      onOpen={onOpen}
    />
  );
}

/* --------------------------------------------------------------- Bottom bar */

export function BottomBar({ onAddExpense, onMore }: { onAddExpense: () => void; onMore: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 lg:hidden">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--page)] via-[var(--page)]/70 to-transparent"
      />
      <div className="glass-strong pointer-events-auto mx-auto flex max-w-lg gap-1.5 rounded-[22px] p-1.5">
        <Button size="lg" block onClick={onAddExpense} className="rounded-[16px]">
          <Plus className="size-[18px]" /> Add expense
        </Button>
        <Button
          size="lg"
          variant="ghost"
          onClick={onMore}
          aria-label="More actions"
          className="w-[52px] rounded-[16px] px-0"
        >
          <Ellipsis className="size-5" />
        </Button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Skeleton */

export function TabSkeleton() {
  const bar = "rounded-lg animate-shimmer";
  return (
    <div className="pt-16 lg:pt-20" aria-busy="true" aria-label="Loading tab">
      <div className={cn(bar, "h-8 w-56")} />
      <div className={cn(bar, "mt-4 h-9 w-36 rounded-full")} />
      <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-10">
        <div className="h-[19rem] rounded-[28px] animate-shimmer" />
        <Card className="space-y-3 p-5">
          <div className={cn(bar, "h-4 w-32")} />
          <div className={cn(bar, "h-11 w-full")} />
          <div className={cn(bar, "h-11 w-full")} />
          <div className={cn(bar, "h-11 w-full")} />
        </Card>
      </div>
    </div>
  );
}
