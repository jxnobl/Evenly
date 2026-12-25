"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight, Link2, Plus, Users, Wallet, X } from "lucide-react";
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

  const { data: rows, error } = await supabase.from("tabs").select("id, slug").in("slug", tabs.map((t) => t.slug));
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
  { icon: Wallet, title: "Run a group fund", body: "Collect ambag upfront and see what's left as you spend." },
  { icon: Users, title: "Settle in fewer transfers", body: "Evenly works out who pays whom, via GCash, Maya or QR Ph." },
];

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

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Image src="/icon.svg" alt="" width={30} height={30} className="rounded-[9px]" priority />
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Evenly</span>
        </div>
        <ThemeToggle />
      </header>

      <section className="pb-8 pt-10 animate-rise-in">
        <h1 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
          Split the bill.
          <br />
          <span className="text-ink-muted">Keep the friends.</span>
        </h1>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-muted">
          Track shared expenses, run a group fund, and settle up with GCash, Maya or QR Ph.
        </p>
        <Link
          href="/new"
          className="mt-7 inline-flex h-[52px] items-center gap-2 rounded-2xl bg-brand-500 px-6 text-[15px] font-semibold text-white shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_10px_24px_-10px_rgba(94,106,210,0.9)] transition hover:bg-brand-600 active:scale-[0.98]"
        >
          <Plus className="size-[18px]" /> New tab
        </Link>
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
                    className="flex min-w-0 flex-1 items-center gap-3.5 px-4 py-3.5 transition hover:bg-white/40 dark:hover:bg-white/[0.03]"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-500/12 text-[15px] font-semibold text-brand-600 dark:bg-brand-500/20 dark:text-brand-200">
                      {tab.title.trim().charAt(0).toUpperCase() || "T"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-ink">{tab.title}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-faint">
                        {status ? (
                          <>
                            <span className={cn(settled ? "text-credit dark:text-credit-soft" : "text-ink-muted")}>
                              {settled ? "All settled" : `${formatPeso(status.outstanding)} to settle`}
                            </span>
                            <span aria-hidden>·</span>
                          </>
                        ) : null}
                        <span>{timeAgo(tab.lastVisited)}</span>
                      </span>
                    </span>
                    {!editing && <ChevronRight className="size-[18px] shrink-0 text-ink-faint" aria-hidden />}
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
          {editing && (
            <p className="px-1 text-[12px] text-ink-faint">
              Removing a tab only hides it on this device. Anyone with the link can still open it.
            </p>
          )}
        </section>
      ) : (
        <section className="grid gap-3 animate-rise-in [animation-delay:60ms]">
          {features.map(({ icon: Icon, title, body }) => (
            <Card key={title} className="flex items-start gap-3.5 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/12 text-brand-600 dark:bg-brand-500/20 dark:text-brand-200">
                <Icon className="size-[18px]" />
              </span>
              <span>
                <span className="block text-[15px] font-medium text-ink">{title}</span>
                <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-muted">{body}</span>
              </span>
            </Card>
          ))}
        </section>
      )}

      <footer className="mt-auto pt-12 text-center text-[12px] text-ink-faint">Evenly · Built by EJO</footer>
    </main>
  );
}
