"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { computeSettlements, type Settlement } from "@/lib/algorithm";
import { computeFund, toBalanceEntries, type TabEntry, type TabPayment } from "@/lib/tab-data";
import { supabase } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/errors";
import { forgetTab } from "@/lib/recent-tabs";
import { deleteQrFromStorage } from "@/lib/storage-utils";
import { roundMoney } from "@/lib/money";
import { useFeedback } from "@/components/ui/feedback";
import { Card, registerMemberTones } from "@/components/ui/controls";
import { useTab } from "@/components/tab/use-tab";
import {
  Activity,
  BalanceHero,
  BottomBar,
  FundCard,
  SettleUpCard,
  TabHeader,
  TabSkeleton,
} from "@/components/tab/sections";
import { EntryDetailSheet, EntrySheet } from "@/components/tab/entry-sheets";
import {
  FundSheet,
  MembersSheet,
  MoreSheet,
  PaymentDetailSheet,
  ProfileSheet,
  RenameSheet,
  SettleSheet,
} from "@/components/tab/other-sheets";

/* "Which one are you?" is remembered per tab, on this device only. */
const identityListeners = new Set<() => void>();
function subscribeIdentity(callback: () => void) {
  identityListeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    identityListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}
function setIdentity(slug: string, memberId: string | null) {
  if (memberId) localStorage.setItem(`user_${slug}`, memberId);
  else localStorage.removeItem(`user_${slug}`);
  identityListeners.forEach((listener) => listener());
}

type OpenSheet =
  | { type: "entry"; entry: TabEntry | null; kind: "expense" | "income" }
  | { type: "entry-detail"; entry: TabEntry }
  | { type: "payment-detail"; payment: TabPayment }
  | { type: "settle"; settlement: Settlement }
  | { type: "fund"; view: "setup" | "contribute" | "manage" }
  | { type: "members" }
  | { type: "profile" }
  | { type: "rename" }
  | { type: "more" }
  | null;

export default function TabPage() {
  const router = useRouter();
  const params = useParams();
  const slug = (Array.isArray(params?.slug) ? params.slug[0] : (params?.slug as string)) || "";
  const { state, reload } = useTab(slug);
  const { toast, confirm } = useFeedback();

  const storedMeId = useSyncExternalStore(
    subscribeIdentity,
    () => localStorage.getItem(`user_${slug}`),
    () => null,
  );
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [sheetKey, setSheetKey] = useState(0);
  const [activityLimit, setActivityLimit] = useState(25);

  const data = state.status === "ready" ? state.data : null;

  const derived = useMemo(() => {
    if (!data) return null;
    const { members, entries, payments, tab } = data;
    const balanceEntries = toBalanceEntries(entries);
    const holder = members.find((m) => m.id === tab.fund_holder_id) ?? null;
    const names = new Map(members.map((m) => [m.id, m.name]));
    const involved = new Set<string>([
      ...entries.flatMap((e) => [e.payerMemberId, ...e.splits.map((s) => s.memberId)]),
      ...payments.flatMap((p) => [p.payer_id, p.receiver_id]),
      ...(holder ? [holder.id] : []),
    ]);
    const settlements = computeSettlements(members, balanceEntries, payments);
    // Balances from the transfers themselves, so a person's balance always
    // matches what Settle up shows (old entries can carry a stray centavo).
    const balances: Record<string, number> = {};
    for (const s of settlements) {
      balances[s.creditorId] = roundMoney((balances[s.creditorId] ?? 0) + s.amount);
      balances[s.debtorId] = roundMoney((balances[s.debtorId] ?? 0) - s.amount);
    }
    return {
      holder,
      balances,
      settlements,
      fund: computeFund(holder?.id ?? null, entries, payments),
      totalSpent: roundMoney(entries.filter((e) => !e.is_income).reduce((sum, e) => sum + e.amount, 0)),
      nameOf: (id: string) => names.get(id) ?? "Someone",
      isInvolved: (id: string) => involved.has(id),
    };
  }, [data]);

  const open = (next: OpenSheet) => {
    setSheetKey((k) => k + 1);
    setSheet(next);
  };
  const close = () => setSheet(null);
  const refresh = () => void reload();

  if (state.status === "loading") {
    return (
      <main className="mx-auto max-w-lg px-5 lg:max-w-6xl lg:px-8">
        <TabSkeleton />
      </main>
    );
  }

  if (state.status !== "ready" || !data || !derived) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-5 text-center">
        <Card className="w-full p-8">
          <p className="text-[17px] font-semibold text-ink">
            {state.status === "missing" ? "This tab doesn't exist" : "Couldn't load this tab"}
          </p>
          <p className="mt-2 text-[14px] text-ink-muted">
            {state.status === "missing"
              ? "It may have been deleted, or the link is incomplete."
              : state.status === "error"
                ? state.message
                : "Check your connection and try again."}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            {state.status === "error" && (
              <button
                type="button"
                onClick={refresh}
                className="h-11 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white"
              >
                Try again
              </button>
            )}
            <Link
              href="/"
              className="glass inline-flex h-11 items-center rounded-xl px-4 text-sm font-semibold text-ink"
            >
              All tabs
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const { tab, members, entries, payments } = data;
  registerMemberTones(members.map((m) => m.id));
  const meId = storedMeId && members.some((m) => m.id === storedMeId) ? storedMeId : null;
  const me = members.find((m) => m.id === meId) ?? null;
  const { holder, balances, settlements, fund, nameOf, isInvolved, totalSpent } = derived;

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: tab.title, text: `Join “${tab.title}” on Evenly`, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Invite link copied");
    } catch {
      toast("Couldn't copy the link. Copy it from the address bar.", "error");
    }
  };

  const deleteTab = async () => {
    const ok = await confirm({
      title: `Delete “${tab.title}”?`,
      message: "Every expense, payment and balance in it is deleted for everyone. This can't be undone.",
      confirmLabel: "Delete tab",
      destructive: true,
    });
    if (!ok) return;
    try {
      await Promise.all(members.map((m) => (m.qr_image_url ? deleteQrFromStorage(m.qr_image_url) : null)));
      if (tab.fund_holder_id) await supabase.from("tabs").update({ fund_holder_id: null }).eq("id", tab.id);
      const { error } = await supabase.from("tabs").delete().eq("id", tab.id);
      if (error) throw error;
      forgetTab(tab.slug);
      setIdentity(slug, null);
      toast("Tab deleted");
      router.push("/");
    } catch (err) {
      toast(getErrorMessage(err, "Couldn't delete the tab"), "error");
    }
  };

  const defaultPayer = meId ?? members[0]?.id ?? "";
  const myShare = meId
    ? roundMoney(
        entries
          .filter((e) => !e.is_income)
          .reduce((sum, e) => sum + (e.splits.find((s) => s.memberId === meId)?.amountOwed ?? 0), 0),
      )
    : 0;
  const addExpense = () => open({ type: "entry", entry: null, kind: "expense" });

  return (
    <main className="mx-auto max-w-lg px-5 pb-36 lg:max-w-6xl lg:px-8 lg:pb-16">
      <TabHeader
        title={tab.title}
        members={members}
        onMembers={() => open({ type: "members" })}
        onShare={share}
        onRename={() => open({ type: "rename" })}
        onDelete={deleteTab}
        onAddExpense={addExpense}
        onMore={() => open({ type: "more" })}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="space-y-8">
          <BalanceHero
            members={members}
            meId={meId}
            balance={meId ? (balances[meId] ?? 0) : 0}
            settlements={settlements}
            nameOf={nameOf}
            totalSpent={totalSpent}
            myShare={myShare}
            entryCount={entries.length}
            onClaim={(id) => setIdentity(slug, id)}
            onSwitch={() => setIdentity(slug, null)}
            onPaymentDetails={() => open({ type: "profile" })}
            onSettle={(s) => open({ type: "settle", settlement: s })}
          />

          <SettleUpCard
            settlements={settlements}
            meId={meId}
            nameOf={nameOf}
            onSettle={(s) => open({ type: "settle", settlement: s })}
          />

          <FundCard
            holder={holder}
            fund={fund}
            onSetUp={() => open({ type: "fund", view: "setup" })}
            onContribute={() => open({ type: "fund", view: "contribute" })}
            onManage={() => open({ type: "fund", view: "manage" })}
          />
        </div>

        <Activity
          entries={entries}
          payments={payments}
          meId={meId}
          holderId={holder?.id ?? null}
          nameOf={nameOf}
          limit={activityLimit}
          onShowAll={() => setActivityLimit(Infinity)}
          onOpenEntry={(entry) => open({ type: "entry-detail", entry })}
          onOpenPayment={(payment) => open({ type: "payment-detail", payment })}
          onAddExpense={addExpense}
        />
      </div>

      <BottomBar onAddExpense={addExpense} onMore={() => open({ type: "more" })} />

      {sheet?.type === "entry" && (
        <EntrySheet
          key={sheetKey}
          tabId={tab.id}
          members={members}
          holder={holder}
          entry={sheet.entry}
          initialKind={sheet.kind}
          defaultPayerId={defaultPayer}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {sheet?.type === "entry-detail" && (
        <EntryDetailSheet
          key={sheetKey}
          entry={sheet.entry}
          holderId={holder?.id ?? null}
          meId={meId}
          nameOf={nameOf}
          onClose={close}
          onEdit={() => open({ type: "entry", entry: sheet.entry, kind: sheet.entry.is_income ? "income" : "expense" })}
          onDeleted={refresh}
        />
      )}
      {sheet?.type === "payment-detail" && (
        <PaymentDetailSheet
          key={sheetKey}
          payment={sheet.payment}
          holderId={holder?.id ?? null}
          nameOf={nameOf}
          onClose={close}
          onDeleted={refresh}
        />
      )}
      {sheet?.type === "settle" && (
        <SettleSheet
          key={sheetKey}
          tabId={tab.id}
          settlement={sheet.settlement}
          members={members}
          meId={meId}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {sheet?.type === "fund" && (
        <FundSheet
          key={sheetKey}
          tabId={tab.id}
          members={members}
          holder={holder}
          fund={fund}
          view={sheet.view === "contribute" && !holder ? "setup" : sheet.view}
          meId={meId}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {sheet?.type === "members" && (
        <MembersSheet
          key={sheetKey}
          tabId={tab.id}
          members={members}
          balances={balances}
          meId={meId}
          isInvolved={isInvolved}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {sheet?.type === "profile" && me && <ProfileSheet key={sheetKey} member={me} onClose={close} onSaved={refresh} />}
      {sheet?.type === "rename" && (
        <RenameSheet key={sheetKey} tabId={tab.id} title={tab.title} onClose={close} onSaved={refresh} />
      )}
      {sheet?.type === "more" && (
        <MoreSheet
          key={sheetKey}
          hasFund={holder !== null}
          hasMe={me !== null}
          onClose={close}
          onIncome={() => open({ type: "entry", entry: null, kind: "income" })}
          onFund={() => open({ type: "fund", view: holder ? "contribute" : "setup" })}
          onPaymentDetails={() => open({ type: "profile" })}
        />
      )}
    </main>
  );
}
