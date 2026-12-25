"use client";

import { useState } from "react";
import { ArrowDownLeft, Check, PiggyBank, Receipt } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/errors";
import { formatPeso, parseAmount, roundMoney, splitEvenly } from "@/lib/money";
import type { TabEntry, TabMember } from "@/lib/tab-data";
import { cn } from "@/lib/cn";
import { AmountInput, Avatar, Button, Field, MemberPicker, Segmented, TextInput } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { useFeedback } from "@/components/ui/feedback";

type Kind = "expense" | "income";
type Mode = "equal" | "exact";

interface EntrySheetProps {
  tabId: string;
  members: TabMember[];
  holder: TabMember | null;
  /** Entry being edited, or null to add one. */
  entry: TabEntry | null;
  initialKind: Kind;
  defaultPayerId: string;
  onClose: () => void;
  onSaved: () => void;
}

/** Add or edit an expense (someone paid for the group) or income (someone received money for it). */
export function EntrySheet({ tabId, members, holder, entry, initialKind, defaultPayerId, onClose, onSaved }: EntrySheetProps) {
  const { toast } = useFeedback();
  const editing = entry !== null;
  const allIds = members.map((m) => m.id);

  const initiallyEven =
    !entry ||
    entry.splits.length === 0 ||
    (() => {
      const even = splitEvenly(entry.amount, entry.splits.map((s) => s.memberId));
      return entry.splits.every((s) => Math.abs(s.amountOwed - even[s.memberId]) <= 0.011);
    })();

  const [kind, setKind] = useState<Kind>(entry ? (entry.is_income ? "income" : "expense") : initialKind);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [amountText, setAmountText] = useState(entry ? entry.amount.toFixed(2) : "");
  const [payerId, setPayerId] = useState(entry?.payerMemberId ?? defaultPayerId);
  const [viaFund, setViaFund] = useState(holder ? (entry ? entry.payerMemberId === holder.id : true) : false);
  const [mode, setMode] = useState<Mode>(initiallyEven ? "equal" : "exact");
  const [sharers, setSharers] = useState<string[]>(entry ? entry.splits.map((s) => s.memberId) : allIds);
  const [exact, setExact] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      members.map((m) => {
        const split = entry?.splits.find((s) => s.memberId === m.id);
        return [m.id, split && !initiallyEven ? split.amountOwed.toFixed(2) : ""];
      })
    )
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const amount = parseAmount(amountText);
  const validAmount = Number.isFinite(amount) && amount > 0;
  const effectivePayer = holder && viaFund ? holder.id : payerId;
  const evenShares = validAmount ? splitEvenly(amount, sharers) : {};
  const exactTotal = roundMoney(Object.values(exact).reduce((sum, v) => sum + (parseAmount(v) || 0), 0));
  const exactLeft = validAmount ? roundMoney(amount - exactTotal) : 0;
  const isIncome = kind === "income";

  const fillRest = (id: string) => {
    const current = parseAmount(exact[id]) || 0;
    const value = roundMoney(current + exactLeft);
    if (value > 0) setExact({ ...exact, [id]: value.toFixed(2) });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!title.trim()) return setError(isIncome ? "Say what the money was for." : "Give the expense a name.");
    if (!validAmount) return setError("Enter an amount above zero.");

    let splits: { member_id: string; amount_owed: number }[];
    if (mode === "equal") {
      if (sharers.length === 0) return setError("Pick at least one person.");
      splits = Object.entries(splitEvenly(amount, sharers)).map(([member_id, amount_owed]) => ({ member_id, amount_owed }));
    } else {
      if (Math.abs(exactLeft) > 0.009) {
        return setError(
          exactLeft > 0
            ? `${formatPeso(exactLeft)} still needs to be assigned.`
            : `Shares are ${formatPeso(-exactLeft)} over the total.`
        );
      }
      splits = Object.entries(exact)
        .map(([member_id, value]) => ({ member_id, amount_owed: parseAmount(value) || 0 }))
        .filter((s) => s.amount_owed > 0);
      if (splits.length === 0) return setError("Give at least one person a share.");
    }

    setError(null);
    setSaving(true);
    try {
      const row = { title: title.trim(), amount, payer_member_id: effectivePayer, is_income: isIncome };
      let entryId = entry?.id;
      if (entryId) {
        const { error: updateError } = await supabase.from("expenses").update(row).eq("id", entryId);
        if (updateError) throw updateError;
        const { error: clearError } = await supabase.from("expense_splits").delete().eq("expense_id", entryId);
        if (clearError) throw clearError;
      } else {
        const { data, error: insertError } = await supabase
          .from("expenses")
          .insert([{ ...row, tab_id: tabId }])
          .select("id")
          .single();
        if (insertError) throw insertError;
        entryId = data.id as string;
      }
      const { error: splitError } = await supabase
        .from("expense_splits")
        .insert(splits.map((s) => ({ ...s, expense_id: entryId })));
      if (splitError) throw splitError;
      // Touch the entry once its shares exist, so other open devices reload
      // after the shares are written rather than before.
      await supabase.from("expenses").update({ amount }).eq("id", entryId);

      toast(editing ? "Changes saved" : isIncome ? "Income recorded" : "Expense added");
      onSaved();
      onClose();
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Couldn't save. Check your connection and try again."));
      setSaving(false);
    }
  };

  const heading = editing ? (isIncome ? "Edit income" : "Edit expense") : isIncome ? "Record income" : "Add expense";

  return (
    <Sheet
      open
      onClose={onClose}
      title={heading}
      description={
        isIncome
          ? "Money the group received, like reselling something. It's shared out as credit."
          : "Something one person paid for the group."
      }
      footer={
        <Button type="submit" form="entry-form" size="lg" block loading={saving}>
          {editing ? "Save changes" : isIncome ? "Record income" : "Add expense"}
        </Button>
      }
    >
      <form id="entry-form" onSubmit={save} className="space-y-5" noValidate>
        {!editing && (
          <Segmented<Kind>
            label="Entry type"
            value={kind}
            onChange={setKind}
            options={[
              { value: "expense", label: <><Receipt className="size-4" /> Expense</> },
              { value: "income", label: <><ArrowDownLeft className="size-4" /> Income</> },
            ]}
          />
        )}

        <div className="grid grid-cols-[1fr_9.5rem] gap-3">
          <Field label={isIncome ? "What for" : "Description"}>
            {(id) => (
              <TextInput
                id={id}
                data-autofocus
                placeholder={isIncome ? "Resold ticket" : "Dinner, Grab…"}
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
              />
            )}
          </Field>
          <Field label="Amount">
            {(id) => <AmountInput id={id} value={amountText} onChange={(e) => setAmountText(e.target.value)} />}
          </Field>
        </div>

        {holder && (
          <button
            type="button"
            role="switch"
            aria-checked={viaFund}
            onClick={() => setViaFund((v) => !v)}
            className={cn(
              "flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition",
              viaFund ? "border-brand-500/50 bg-brand-500/10 dark:bg-brand-500/15" : "field"
            )}
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-200">
              <PiggyBank className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium text-ink">
                {isIncome ? "Goes into the group fund" : "Paid from the group fund"}
              </span>
              <span className="block text-[12px] text-ink-muted">Held by {holder.name}</span>
            </span>
            <span
              aria-hidden
              className={cn(
                "relative h-6 w-10 shrink-0 rounded-full transition",
                viaFund ? "bg-brand-500" : "bg-black/15 dark:bg-white/15"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left]",
                  viaFund ? "left-[18px]" : "left-0.5"
                )}
              />
            </span>
          </button>
        )}

        {!(holder && viaFund) && (
          <div className="space-y-2">
            <p className="text-[13px] font-medium text-ink-muted">{isIncome ? "Who received it" : "Who paid"}</p>
            <MemberPicker members={members} selected={[payerId]} onToggle={setPayerId} />
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] font-medium text-ink-muted">{isIncome ? "Shared by" : "Split between"}</p>
            <div className="w-44">
              <Segmented<Mode>
                label="Split method"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "equal", label: "Equally" },
                  { value: "exact", label: "Exact" },
                ]}
              />
            </div>
          </div>

          {mode === "equal" ? (
            <>
              <MemberPicker
                members={members}
                selected={sharers}
                onToggle={(id) =>
                  setSharers((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
                }
                trailing={(id) =>
                  sharers.includes(id) ? <Check className="size-3.5 text-brand-600 dark:text-brand-300" /> : null
                }
              />
              <div className="flex items-center justify-between text-[12px] text-ink-faint">
                <span>
                  {sharers.length} of {members.length} people
                </span>
                {validAmount && sharers.length > 0 && (
                  <span className="tabular-nums">
                    {formatPeso(Math.min(...Object.values(evenShares)))}
                    {new Set(Object.values(evenShares)).size > 1 && `–${formatPeso(Math.max(...Object.values(evenShares)))}`} each
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSharers(sharers.length === members.length ? [] : allIds)}
                  className="font-medium text-brand-600 dark:text-brand-300"
                >
                  {sharers.length === members.length ? "Clear" : "Everyone"}
                </button>
              </div>
            </>
          ) : (
            <>
              <ul className="space-y-2">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center gap-3">
                    <Avatar name={m.name} seed={m.id} size="sm" className="ring-0" />
                    <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{m.name}</span>
                    {exactLeft > 0.009 && !(parseAmount(exact[m.id]) > 0) && (
                      <button
                        type="button"
                        onClick={() => fillRest(m.id)}
                        className="text-[12px] font-medium text-brand-600 dark:text-brand-300"
                      >
                        Rest
                      </button>
                    )}
                    <div className="w-32">
                      <AmountInput
                        aria-label={`${m.name}'s share`}
                        value={exact[m.id] ?? ""}
                        onChange={(e) => setExact({ ...exact, [m.id]: e.target.value })}
                        className="h-10 text-right text-[15px]"
                      />
                    </div>
                  </li>
                ))}
              </ul>
              {validAmount && (
                <p
                  className={cn(
                    "rounded-xl px-3.5 py-2.5 text-[13px] tabular-nums",
                    Math.abs(exactLeft) <= 0.009
                      ? "bg-credit/10 text-credit dark:text-credit-soft"
                      : exactLeft > 0
                        ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        : "bg-debit/10 text-debit dark:text-debit-soft"
                  )}
                >
                  {Math.abs(exactLeft) <= 0.009
                    ? `All ${formatPeso(amount)} assigned`
                    : exactLeft > 0
                      ? `${formatPeso(exactLeft)} left to assign`
                      : `${formatPeso(-exactLeft)} over the total`}
                </p>
              )}
            </>
          )}
        </div>

        {error && (
          <p role="alert" className="text-[14px] text-debit dark:text-debit-soft">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}

/* ------------------------------------------------------------- Entry detail */

export function EntryDetailSheet({
  entry,
  holderId,
  meId,
  nameOf,
  onClose,
  onEdit,
  onDeleted,
}: {
  entry: TabEntry;
  holderId: string | null;
  meId: string | null;
  nameOf: (id: string) => string;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const { confirm, toast } = useFeedback();
  const [deleting, setDeleting] = useState(false);
  const fromFund = holderId !== null && entry.payerMemberId === holderId;
  const when = new Date(entry.created_at).toLocaleString("en-PH", {
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const remove = async () => {
    const ok = await confirm({
      title: `Delete “${entry.title || "this entry"}”?`,
      message: "Everyone's balances will be recalculated without it.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    const { error } = await supabase.from("expenses").delete().eq("id", entry.id);
    if (error) {
      toast(getErrorMessage(error, "Couldn't delete it"), "error");
      setDeleting(false);
      return;
    }
    toast("Deleted");
    onDeleted();
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={entry.title || (entry.is_income ? "Income" : "Expense")}
      description={when}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={remove} loading={deleting} className="text-debit dark:text-debit-soft">
            Delete
          </Button>
          <Button onClick={onEdit}>Edit</Button>
        </div>
      }
    >
      <div className="field rounded-2xl p-4">
        <p className="text-[13px] text-ink-muted">
          {entry.is_income
            ? fromFund
              ? "Went into the group fund"
              : `Received by ${nameOf(entry.payerMemberId)}`
            : fromFund
              ? `Paid from the group fund (${nameOf(entry.payerMemberId)})`
              : `Paid by ${nameOf(entry.payerMemberId)}`}
        </p>
        <p
          className={cn(
            "mt-1 text-[30px] font-semibold tracking-[-0.035em] tabular-nums",
            entry.is_income ? "text-credit dark:text-credit-soft" : "text-ink"
          )}
        >
          {entry.is_income && "+"}
          {formatPeso(entry.amount)}
        </p>
      </div>

      <p className="mb-2 mt-5 text-[13px] font-medium text-ink-muted">{entry.is_income ? "Shared by" : "Split between"}</p>
      <ul className="divide-y divide-[var(--hairline)]">
        {entry.splits.map((s) => (
          <li key={s.memberId} className="flex items-center gap-3 py-2.5">
            <Avatar name={nameOf(s.memberId)} seed={s.memberId} size="sm" className="ring-0" />
            <span className="flex-1 text-[14px] text-ink">
              {nameOf(s.memberId)}
              {s.memberId === meId && <span className="text-ink-faint"> (you)</span>}
            </span>
            <span className="text-[14px] font-medium tabular-nums text-ink">{formatPeso(s.amountOwed)}</span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
