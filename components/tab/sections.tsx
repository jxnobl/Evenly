"use client";

import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Ellipsis,
  HandCoins,
  Link2,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Trash2,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { Settlement } from "@/lib/algorithm";
import type { FundSummary, TabEntry, TabMember, TabPayment } from "@/lib/tab-data";
import { isContribution } from "@/lib/tab-data";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/cn";
import { Avatar, Button, Card, SectionHeader } from "@/components/ui/controls";
import { Menu } from "@/components/ui/menu";
import { ThemeToggle } from "@/components/theme-toggle";

type NameOf = (id: string) => string;

/* ------------------------------------------------------------------ Header */

export function TabHeader({
  title,
  members,
  onMembers,
  onShare,
  onRename,
  onDelete,
}: {
  title: string;
  members: TabMember[];
  onMembers: () => void;
  onShare: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 -mx-5 mb-2 px-5 pt-[env(safe-area-inset-top)]">
      <div className="absolute inset-0 -z-10 bg-[var(--page)]/70 backdrop-blur-xl [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" />
      <div className="flex h-14 items-center gap-1">
        <Link
          href="/"
          aria-label="All tabs"
          className="-ml-2 inline-flex size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-black/[0.05] hover:text-ink dark:hover:bg-white/[0.07]"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
        </div>
        <button
          type="button"
          onClick={onMembers}
          aria-label={`${members.length} people. Manage people`}
          className="flex h-10 items-center rounded-xl px-1.5 transition hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
        >
          <span className="flex -space-x-1.5">
            {members.slice(0, 3).map((m) => (
              <Avatar key={m.id} name={m.name} seed={m.id} size="sm" className="size-7 text-[10px]" />
            ))}
          </span>
          {members.length > 3 && (
            <span className="ml-1.5 text-[12px] font-medium tabular-nums text-ink-muted">+{members.length - 3}</span>
          )}
        </button>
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
  );
}

/* ------------------------------------------------------------- Your balance */

export function BalanceHero({
  members,
  meId,
  balance,
  totalSpent,
  entryCount,
  onClaim,
  onSwitch,
  onPaymentDetails,
}: {
  members: TabMember[];
  meId: string | null;
  balance: number;
  totalSpent: number;
  entryCount: number;
  onClaim: (id: string) => void;
  onSwitch: () => void;
  onPaymentDetails: () => void;
}) {
  const me = members.find((m) => m.id === meId);

  if (!me) {
    return (
      <Card className="p-5 animate-rise-in">
        <p className="text-[15px] font-semibold text-ink">Which one are you?</p>
        <p className="mt-1 text-[13px] text-ink-muted">
          Pick your name to see what you owe. It&apos;s remembered on this device only.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onClaim(m.id)}
              className="field flex h-10 items-center gap-2 rounded-full pl-1 pr-3.5 text-[13px] font-medium text-ink transition hover:border-brand-500/50 active:scale-[0.97]"
            >
              <Avatar name={m.name} seed={m.id} size="sm" className="ring-0" />
              {m.name}
            </button>
          ))}
        </div>
      </Card>
    );
  }

  const square = Math.abs(balance) < 0.01;
  const owed = balance > 0;
  const missingDetails = !me.account_number && !me.qr_image_url;

  return (
    <Card className="relative overflow-hidden p-5 animate-rise-in">
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -right-16 -top-20 size-56 rounded-full blur-3xl",
          square ? "bg-brand-500/15" : owed ? "bg-credit/20" : "bg-debit/15"
        )}
      />
      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Avatar name={me.name} seed={me.id} size="sm" className="ring-0" />
          <span className="text-[14px] font-medium text-ink">{me.name}</span>
        </div>
        <button type="button" onClick={onSwitch} className="text-[13px] font-medium text-brand-600 dark:text-brand-300">
          Not you?
        </button>
      </div>

      <div className="relative mt-5">
        <p className="text-[13px] font-medium text-ink-muted">
          {square ? "You're all square" : owed ? "You're owed" : "You owe"}
        </p>
        <p
          className={cn(
            "mt-1 text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums",
            square ? "text-ink" : owed ? "text-credit dark:text-credit-soft" : "text-debit dark:text-debit-soft"
          )}
        >
          {formatPeso(Math.abs(balance))}
        </p>
      </div>

      <div className="relative mt-5 flex items-center justify-between gap-3 border-t hairline pt-4 text-[13px]">
        <span className="min-w-0">
          <span className="block text-ink-faint">Group spend</span>
          <span className="block font-medium tabular-nums text-ink">
            {formatPeso(totalSpent)}
            <span className="font-normal text-ink-faint">
              {" "}
              · {entryCount} {entryCount === 1 ? "entry" : "entries"}
            </span>
          </span>
        </span>
        <button
          type="button"
          onClick={onPaymentDetails}
          className={cn(
            "flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 font-medium whitespace-nowrap transition",
            missingDetails
              ? "bg-brand-500/12 text-brand-600 hover:bg-brand-500/18 dark:bg-brand-500/20 dark:text-brand-200"
              : "text-ink-muted hover:bg-black/[0.04] hover:text-ink dark:hover:bg-white/[0.06]"
          )}
        >
          <Wallet className="size-3.5" /> {missingDetails ? "Add payment info" : "Payment info"}
        </button>
      </div>
    </Card>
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
    (a, b) => Number(b.debtorId === meId || b.creditorId === meId) - Number(a.debtorId === meId || a.creditorId === meId)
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
          <div className="flex items-center gap-3 px-5 py-5">
            <span className="flex size-10 items-center justify-center rounded-full bg-credit/12 text-credit dark:text-credit-soft">
              <CircleCheck className="size-5" />
            </span>
            <div>
              <p className="text-[15px] font-medium text-ink">Everyone&apos;s square</p>
              <p className="text-[13px] text-ink-muted">No one owes anything right now.</p>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--hairline)]">
            {ordered.map((s) => {
              const youPay = s.debtorId === meId;
              const youGet = s.creditorId === meId;
              return (
                <li key={`${s.debtorId}-${s.creditorId}`} className="flex items-center gap-3 px-4 py-3.5">
                  <span className="flex items-center">
                    <Avatar name={nameOf(s.debtorId)} seed={s.debtorId} size="sm" />
                    <ArrowRight className="mx-1 size-3.5 text-ink-faint" aria-hidden />
                    <Avatar name={nameOf(s.creditorId)} seed={s.creditorId} size="sm" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-ink">
                      <span className="font-medium">{youPay ? "You" : nameOf(s.debtorId)}</span>
                      <span className="text-ink-muted"> {youPay ? "pay" : "pays"} </span>
                      <span className="font-medium">{youGet ? "you" : nameOf(s.creditorId)}</span>
                    </span>
                    <span
                      className={cn(
                        "block text-[15px] font-semibold tabular-nums",
                        youPay ? "text-debit dark:text-debit-soft" : youGet ? "text-credit dark:text-credit-soft" : "text-ink"
                      )}
                    >
                      {formatPeso(s.amount)}
                    </span>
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
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-500/12 text-brand-600 dark:bg-brand-500/20 dark:text-brand-200">
          <PiggyBank className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-ink">Group fund</span>
          <span className="block text-[13px] text-ink-muted">Collect ambag upfront, then spend from it.</span>
        </span>
        <Button variant="secondary" size="sm" onClick={onSetUp}>
          Set up
        </Button>
      </Card>
    );
  }

  const short = fund.balance < -0.005;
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
          <button type="button" onClick={onManage} className="text-[13px] font-medium text-brand-600 dark:text-brand-300">
            Manage
          </button>
        }
      />
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-ink-muted">{short ? "Fund is short" : "Left in fund"}</p>
            <p
              className={cn(
                "mt-1 text-[30px] font-semibold leading-none tracking-[-0.035em] tabular-nums",
                short ? "text-debit dark:text-debit-soft" : "text-ink"
              )}
            >
              {formatPeso(Math.abs(fund.balance))}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-muted">
              <Avatar name={holder.name} seed={holder.id} size="xs" className="ring-0" />
              Held by <span className="font-medium text-ink">{holder.name}</span>
            </p>
          </div>
          <Button size="sm" onClick={onContribute}>
            <Plus className="size-4" /> Add ambag
          </Button>
        </div>

        <dl className={cn("mt-5 grid gap-2 border-t hairline pt-4", stats.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-[12px] text-ink-faint">{s.label}</dt>
              <dd className="mt-0.5 truncate text-[14px] font-medium tabular-nums text-ink">{formatPeso(s.value)}</dd>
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
  | { type: "entry"; at: string; entry: TabEntry }
  | { type: "payment"; at: string; payment: TabPayment };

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
}) {
  const items: ActivityItem[] = [
    ...entries.map((entry) => ({ type: "entry" as const, at: entry.created_at, entry })),
    ...payments.map((payment) => ({ type: "payment" as const, at: payment.created_at, payment })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const visible = items.slice(0, limit);
  const groups: { label: string; items: ActivityItem[] }[] = [];
  for (const item of visible) {
    const label = dayLabel(item.at);
    if (groups.at(-1)?.label === label) groups.at(-1)!.items.push(item);
    else groups.push({ label, items: [item] });
  }

  return (
    <section className="space-y-3">
      <SectionHeader title="Activity" />
      {items.length === 0 ? (
        <Card className="px-5 py-10 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-500/12 text-brand-600 dark:bg-brand-500/20 dark:text-brand-200">
            <Receipt className="size-5" />
          </span>
          <p className="mt-3 text-[15px] font-medium text-ink">Nothing here yet</p>
          <p className="mt-1 text-[13px] text-ink-muted">Add the first expense and Evenly keeps the score.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.label} className="space-y-2">
              <h3 className="px-1 text-[12px] font-medium text-ink-faint">{group.label}</h3>
              <Card className="overflow-hidden">
                <ul className="divide-y divide-[var(--hairline)]">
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
                    )
                  )}
                </ul>
              </Card>
            </div>
          ))}
          {items.length > visible.length && (
            <Button variant="ghost" block onClick={onShowAll}>
              Show all {items.length}
            </Button>
          )}
        </div>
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
  amount: string;
  amountTone?: string;
  note?: string;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-white/40 dark:hover:bg-white/[0.03]"
      >
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-2xl", tone)}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-ink">{title}</span>
          <span className="block truncate text-[13px] text-ink-muted">{subtitle}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={cn("block text-[15px] font-semibold tabular-nums", amountTone ?? "text-ink")}>{amount}</span>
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
        subtitle={`${fromFund ? "Into group fund" : `${who} collected`} · shared by ${people}`}
        amount={`+${formatPeso(entry.amount)}`}
        amountTone="text-credit dark:text-credit-soft"
        note={myShare !== undefined ? `yours ${formatPeso(myShare)}` : undefined}
        onOpen={onOpen}
      />
    );
  }
  return (
    <RowShell
      icon={<Receipt className="size-[18px]" />}
      tone="bg-brand-500/12 text-brand-600 dark:bg-brand-500/20 dark:text-brand-200"
      title={entry.title || "Expense"}
      subtitle={`${fromFund ? "From group fund" : `${who} paid`} · ${people}`}
      amount={formatPeso(entry.amount)}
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
        tone="bg-amber-500/12 text-amber-600 dark:text-amber-300"
        title={`${from} added to the fund`}
        subtitle={payment.payer_id === payment.receiver_id ? "Own money, as holder" : `Given to ${to}`}
        amount={formatPeso(payment.amount)}
        onOpen={onOpen}
      />
    );
  }
  return (
    <RowShell
      icon={<ArrowUpRight className="size-[18px]" />}
      tone="bg-black/[0.05] text-ink-muted dark:bg-white/[0.07]"
      title={`${from} paid ${to}`}
      subtitle="Settlement"
      amount={formatPeso(payment.amount)}
      amountTone="text-ink-muted"
      onOpen={onOpen}
    />
  );
}

/* --------------------------------------------------------------- Bottom bar */

export function BottomBar({ onAddExpense, onMore }: { onAddExpense: () => void; onMore: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--page)] via-[var(--page)]/85 to-transparent" />
      <div className="pointer-events-auto mx-auto flex max-w-lg gap-2">
        <Button size="lg" block onClick={onAddExpense}>
          <Plus className="size-[18px]" /> Add expense
        </Button>
        <Button size="lg" variant="secondary" onClick={onMore} aria-label="More actions" className="w-[52px] px-0">
          <Ellipsis className="size-5" />
        </Button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Skeleton */

export function TabSkeleton() {
  const bar = "rounded-lg bg-black/[0.06] dark:bg-white/[0.06] animate-pulse";
  return (
    <div className="space-y-6 pt-16" aria-busy="true" aria-label="Loading tab">
      <Card className="space-y-4 p-5">
        <div className={cn(bar, "h-4 w-24")} />
        <div className={cn(bar, "h-10 w-44")} />
        <div className={cn(bar, "h-4 w-full")} />
      </Card>
      {[0, 1].map((i) => (
        <Card key={i} className="space-y-3 p-5">
          <div className={cn(bar, "h-4 w-32")} />
          <div className={cn(bar, "h-10 w-full")} />
          <div className={cn(bar, "h-10 w-full")} />
        </Card>
      ))}
    </div>
  );
}
