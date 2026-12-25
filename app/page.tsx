"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { BedDouble, Car, ChevronRight, Link2, PiggyBank, Plus, Users, UtensilsCrossed, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { computeSettlements, type Expense, type Split } from "@/lib/algorithm";
import { toBalanceEntries, type TabEntry } from "@/lib/tab-data";
import { formatPeso } from "@/lib/money";
import { forgetTab, readRecentTabs, serverRecentTabs, subscribeRecentTabs, type RecentTab } from "@/lib/recent-tabs";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, IconButton } from "@/components/ui/controls";
import { cn } from "@/lib/cn";

interface TabStatus {
  outstanding: number;
  members: number;
}

/** How much is still unsettled in each recent tab, in as few queries as possible. */
async function fetchStatuses(tabs: RecentTab[]): Promise<Record<string, TabStatus>> {
  const result: Record<string, TabStatus> = {};
  if (tabs.length === 0) return result;

  const { data: rows, error } = await supabase
    .from("tabs")
    .select("id, slug")
    .in(
      "slug",
      tabs.map((t) => t.slug),
    );
  if (error || !rows?.length) return result;
  const tabIds = rows.map((t) => t.id);

  const [membersRes, entriesRes, paymentsRes] = await Promise.all([
    supabase.from("tab_members").select("id, tab_id, name").in("tab_id", tabIds),
    supabase.from("expenses").select("id, tab_id, payer_member_id, amount, is_income").in("tab_id", tabIds),
    supabase.from("payments").select("tab_id, payer_id, receiver_id, amount").in("tab_id", tabIds),
  ]);
  const entryIds = (entriesRes.data ?? []).map((e) => e.id);
  const splitsRes = entryIds.length
    ? await supabase.from("expense_splits").select("expense_id, member_id, amount_owed").in("expense_id", entryIds)
    : { data: [] as { expense_id: string; member_id: string; amount_owed: number }[] };

  const splits: Record<string, Split[]> = {};
  for (const s of splitsRes.data ?? []) {
    (splits[s.expense_id] ??= []).push({ memberId: s.member_id, amountOwed: Number(s.amount_owed) });
  }

  for (const tab of rows) {
    const members = (membersRes.data ?? []).filter((m) => m.tab_id === tab.id);
    const entries: TabEntry[] = (entriesRes.data ?? [])
      .filter((e) => e.tab_id === tab.id)
      .map((e) => ({
        id: e.id,
        title: "",
        created_at: "",
        payerMemberId: e.payer_member_id,
        amount: Number(e.amount),
        is_income: Boolean(e.is_income),
        splits: splits[e.id] ?? [],
      }));
    const payments = (paymentsRes.data ?? [])
      .filter((p) => p.tab_id === tab.id)
      .map((p) => ({ payer_id: p.payer_id, receiver_id: p.receiver_id, amount: Number(p.amount) }));

    const balanceEntries: Expense[] = toBalanceEntries(entries);
    const settlements = computeSettlements(members, balanceEntries, payments);
    result[tab.slug] = {
      outstanding: settlements.reduce((sum, s) => sum + s.amount, 0),
      members: members.length,
    };
  }
  return result;
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function timeAgo(timestamp: number) {
  const minutes = Math.round((timestamp - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return relative.format(days, "day");
  return new Date(timestamp).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

const features = [
  { icon: Link2, title: "Share a link", body: "Friends open it and join. No accounts, no app to install." },
  { icon: PiggyBank, title: "Run a group fund", body: "Collect ambag upfront and see what's left as you spend." },
  {
    icon: Users,
    title: "Settle in fewer transfers",
    body: "Evenly works out who pays whom, via GCash, Maya or QR Ph.",
  },
];

const tileTones = [
  "from-[#7c86e8] to-[#4b55bd]",
  "from-[#34d399] to-[#0f9f6e]",
  "from-[#f4a07e] to-[#d4613e]",
  "from-[#b794f6] to-[#7c4ddb]",
  "from-[#5fd3e0] to-[#0e8fa0]",
  "from-[#f08bb4] to-[#c2417a]",
];

function tileTone(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return tileTones[Math.abs(hash) % tileTones.length];
}

/** A still of the app, so a first-time visitor sees what they're making. */
function Preview() {
  const rows = [
    {
      icon: UtensilsCrossed,
      tone: "bg-orange-500/14 text-orange-600 dark:text-orange-300",
      title: "Samgyup dinner",
      sub: "Mika paid · 4 people",
      amount: "₱3,480",
      cents: ".00",
    },
    {
      icon: Car,
      tone: "bg-teal-500/14 text-teal-700 dark:text-teal-300",
      title: "Grab to Makati",
      sub: "You paid · 4 people",
      amount: "₱612",
      cents: ".50",
    },
    {
      icon: BedDouble,
      tone: "bg-violet-500/14 text-violet-700 dark:text-violet-300",
      title: "Airbnb, 2 nights",
      sub: "Jo paid · 4 people",
      amount: "₱8,200",
      cents: ".00",
    },
  ];
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[22rem] select-none pb-6 pt-2">
      <div className="glass absolute inset-x-6 bottom-0 top-24 rotate-[3deg] rounded-[28px] opacity-70" />
      <div className="surface-hero relative rounded-[26px] p-5">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold">Baguio trip</span>
          <span className="flex -space-x-1">
            {["MK", "JO", "AL", "RS"].map((i, n) => (
              <span
                key={i}
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-[9px] font-semibold ring-2 ring-[#3c43a8]",
                  ["bg-[#0f9f6e]", "bg-[#d97757]", "bg-[#8b5cf6]", "bg-[#0ea5b7]"][n],
                )}
              >
                {i}
              </span>
            ))}
          </span>
        </div>
        <span className="mt-5 inline-flex h-6 items-center gap-1.5 rounded-full bg-emerald-300/20 px-2.5 text-[12px] font-semibold text-emerald-50">
          <span className="size-1.5 rounded-full bg-emerald-300" /> You&apos;re owed
        </span>
        <p className="mt-2 text-[38px] font-semibold leading-none tracking-[-0.045em] tabular-nums">
          ₱1,240<span className="text-[0.6em] text-white/50">.50</span>
        </p>
        <p className="mt-2 text-[13px] text-white/70">From Mika and Jo</p>
      </div>
      <div className="glass relative -mt-3 mx-3 rounded-[22px] py-1.5">
        {rows.map(({ icon: Icon, ...row }) => (
          <div key={row.title} className="flex items-center gap-3 px-3.5 py-2">
            <span className={cn("flex size-9 items-center justify-center rounded-xl", row.tone)}>
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-ink">{row.title}</span>
              <span className="block truncate text-[11px] text-ink-muted">{row.sub}</span>
            </span>
            <span className="text-[13px] font-semibold tabular-nums text-ink">
              {row.amount}
              <span className="opacity-50">{row.cents}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  const recentTabs = useSyncExternalStore(subscribeRecentTabs, readRecentTabs, serverRecentTabs);
  const [statuses, setStatuses] = useState<Record<string, TabStatus>>({});
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchStatuses(recentTabs)
      .then((next) => {
        if (!cancelled) setStatuses((prev) => ({ ...prev, ...next }));
      })
      .catch((err) => console.error("Failed to load tab statuses:", err));
    return () => {
      cancelled = true;
    };
  }, [recentTabs]);

  const hasTabs = recentTabs.length > 0;
  const openCount = recentTabs.filter((t) => (statuses[t.slug]?.outstanding ?? 0) >= 0.01).length;

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-10 pt-[max(0.5rem,env(safe-area-inset-top))] lg:max-w-6xl lg:px-8">
      <header className="flex h-16 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Image
            src="/icon.svg"
            alt=""
            width={32}
            height={32}
            className="rounded-[10px] shadow-[0_4px_12px_-4px_rgba(30,36,90,0.5)]"
            priority
          />
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Evenly</span>
        </div>
        <div className="flex items-center gap-1">
          {hasTabs && (
            <Link
              href="/new"
              className="hidden h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-[13px] font-semibold text-white transition hover:bg-brand-600 lg:inline-flex"
            >
              <Plus className="size-4" /> New tab
            </Link>
          )}
          <ThemeToggle />
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-10 pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start lg:gap-16 lg:pt-20">
        <section className="animate-rise-in">
          <span className="chip inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-ink-muted">
            <span className="size-1.5 rounded-full bg-credit" /> Free · No sign-up · Made for PH barkadas
          </span>
          <h1 className="mt-5 text-[40px] font-semibold leading-[1.02] tracking-[-0.045em] text-ink sm:text-[48px] lg:text-[64px]">
            Split the bill.
            <br />
            <span className="bg-gradient-to-r from-brand-500 via-[#8b6cf0] to-[#0f9f6e] bg-clip-text text-transparent dark:from-brand-300 dark:via-[#b79cff] dark:to-credit-soft">
              Keep the friends.
            </span>
          </h1>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-ink-muted lg:text-[18px]">
            Track shared expenses, run a group fund, and settle up with GCash, Maya or QR Ph.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/new"
              className="inline-flex h-[52px] items-center gap-2 rounded-2xl bg-gradient-to-b from-brand-500 to-brand-600 px-6 text-[15px] font-semibold text-white shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_12px_28px_-10px_rgba(94,106,210,0.9)] transition hover:brightness-110 active:scale-[0.98]"
            >
              <Plus className="size-[18px]" /> New tab
            </Link>
            {hasTabs && (
              <span className="text-[13px] text-ink-faint">
                {openCount > 0
                  ? `${openCount} ${openCount === 1 ? "tab has" : "tabs have"} money to settle`
                  : "Everything's settled"}
              </span>
            )}
          </div>

          {!hasTabs && (
            <ul className="mt-12 hidden gap-6 lg:grid lg:grid-cols-3">
              {features.map(({ icon: Icon, title, body }) => (
                <li key={title}>
                  <Icon className="size-5 text-brand-600 dark:text-brand-300" />
                  <p className="mt-2.5 text-[14px] font-semibold text-ink">{title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {hasTabs ? (
          <section className="space-y-3 animate-rise-in [animation-delay:60ms]">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Your tabs</h2>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="text-[13px] font-medium text-brand-600 dark:text-brand-300"
              >
                {editing ? "Done" : "Edit"}
              </button>
            </div>

            <Card className="divide-y divide-[var(--hairline)] overflow-hidden">
              {recentTabs.map((tab) => {
                const status = statuses[tab.slug];
                const settled = status && status.outstanding < 0.01;
                return (
                  <div key={tab.slug} className="relative flex items-center">
                    <Link
                      href={`/tab/${tab.slug}`}
                      className="flex min-w-0 flex-1 items-center gap-3.5 px-4 py-3.5 transition hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                    >
                      <span
                        className={cn(
                          "flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br text-[16px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]",
                          tileTone(tab.slug),
                        )}
                      >
                        {tab.title.trim().charAt(0).toUpperCase() || "T"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">
                          {tab.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] text-ink-faint">
                          {status ? `${status.members} people · ` : ""}
                          {timeAgo(tab.lastVisited)}
                        </span>
                      </span>
                      {status && !editing && (
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums",
                            settled ? "bg-credit/12 text-credit dark:text-credit-soft" : "chip text-ink",
                          )}
                        >
                          {settled ? "Settled" : formatPeso(status.outstanding)}
                        </span>
                      )}
                      {!editing && <ChevronRight className="-ml-1 size-[18px] shrink-0 text-ink-faint" aria-hidden />}
                    </Link>
                    {editing && (
                      <IconButton
                        label={`Remove ${tab.title} from this list`}
                        tone="danger"
                        onClick={() => forgetTab(tab.slug)}
                        className="mr-2"
                      >
                        <X className="size-[18px]" />
                      </IconButton>
                    )}
                  </div>
                );
              })}
            </Card>
            <p className="px-1 text-[12px] text-ink-faint">
              {editing
                ? "Removing a tab only hides it on this device. Anyone with the link can still open it."
                : "Amounts show what's still unsettled in each tab."}
            </p>
          </section>
        ) : (
          <section className="animate-rise-in [animation-delay:60ms]">
            <Preview />
            <ul className="mt-6 grid gap-3 lg:hidden">
              {features.map(({ icon: Icon, title, body }) => (
                <li key={title} className="glass flex items-start gap-3.5 rounded-3xl p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/12 text-brand-600 dark:bg-brand-500/20 dark:text-brand-200">
                    <Icon className="size-[18px]" />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold text-ink">{title}</span>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <footer className="mt-auto pt-16 text-center text-[12px] text-ink-faint">Evenly · Built by EJO</footer>
    </main>
  );
}
