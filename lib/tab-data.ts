import { supabase } from "./supabase";
import type { Expense, Member, PaymentRecord, Split } from "./algorithm";

export { computeFund, isContribution, toBalanceEntries, type FundSummary } from "./fund";

export interface TabRecord {
  id: string;
  slug: string;
  title: string;
  /** Member holding the group fund; null when the tab has no fund. */
  fund_holder_id: string | null;
}

export interface TabMember extends Member {
  payment_method: string | null;
  account_number: string | null;
  qr_image_url: string | null;
}

export interface TabEntry extends Expense {
  title: string;
  /** Money received from outside the group (e.g. a resale), shared out as credit. */
  is_income: boolean;
  created_at: string;
}

/**
 * settlement: someone paying back what they owe.
 * contribution: money put into the group fund upfront ("ambag").
 * null: recorded before payment types existed.
 */
export type PaymentKind = "settlement" | "contribution" | null;

export interface TabPayment extends PaymentRecord {
  id: string;
  kind: PaymentKind;
  created_at: string;
}

export interface TabData {
  tab: TabRecord;
  members: TabMember[];
  entries: TabEntry[];
  payments: TabPayment[];
}

/** Loads a tab and everything in it, or null if no tab has that slug. */
export async function fetchTab(slug: string): Promise<TabData | null> {
  // select("*") so the page still loads before the group-fund columns exist.
  const { data: tab, error: tabError } = await supabase.from("tabs").select("*").eq("slug", slug).maybeSingle();
  if (tabError) throw tabError;
  if (!tab) return null;

  const [membersRes, entriesRes, paymentsRes] = await Promise.all([
    supabase
      .from("tab_members")
      .select("id, name, payment_method, account_number, qr_image_url, created_at")
      .eq("tab_id", tab.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("expenses")
      .select("id, title, payer_member_id, amount, is_income, created_at")
      .eq("tab_id", tab.id)
      .order("created_at", { ascending: false }),
    supabase.from("payments").select("*").eq("tab_id", tab.id).order("created_at", { ascending: false }),
  ]);
  if (membersRes.error) throw membersRes.error;
  if (entriesRes.error) throw entriesRes.error;
  if (paymentsRes.error) throw paymentsRes.error;

  const entryIds = (entriesRes.data ?? []).map((e) => e.id);
  const splitsByEntry: Record<string, Split[]> = {};
  if (entryIds.length > 0) {
    const { data: splits, error } = await supabase
      .from("expense_splits")
      .select("expense_id, member_id, amount_owed")
      .in("expense_id", entryIds);
    if (error) throw error;
    for (const s of splits ?? []) {
      (splitsByEntry[s.expense_id] ??= []).push({ memberId: s.member_id, amountOwed: Number(s.amount_owed) });
    }
  }

  return {
    tab: { id: tab.id, slug: tab.slug, title: tab.title, fund_holder_id: tab.fund_holder_id ?? null },
    members: (membersRes.data ?? []).map((m) => ({
      id: m.id,
      name: m.name,
      payment_method: m.payment_method,
      account_number: m.account_number,
      qr_image_url: m.qr_image_url,
    })),
    entries: (entriesRes.data ?? []).map((e) => ({
      id: e.id,
      title: e.title ?? "",
      payerMemberId: e.payer_member_id,
      amount: Number(e.amount),
      is_income: Boolean(e.is_income),
      created_at: e.created_at,
      splits: splitsByEntry[e.id] ?? [],
    })),
    payments: (paymentsRes.data ?? []).map((p) => ({
      id: p.id,
      payer_id: p.payer_id,
      receiver_id: p.receiver_id,
      amount: Number(p.amount),
      kind: (p.kind ?? null) as PaymentKind,
      created_at: p.created_at,
    })),
  };
}

/** True when an error means the database doesn't have the group-fund columns yet. */
export function isMissingColumn(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === "PGRST204" || code === "42703";
}

export async function recordPayment(row: {
  tab_id: string;
  payer_id: string;
  receiver_id: string;
  amount: number;
  kind: Exclude<PaymentKind, null>;
}) {
  const { error } = await supabase.from("payments").insert([row]);
  if (!error) return;
  if (isMissingColumn(error) && row.kind === "settlement") {
    // Database not updated yet: a settlement still works without its type.
    const { kind: _kind, ...withoutKind } = row;
    void _kind;
    const retry = await supabase.from("payments").insert([withoutKind]);
    if (retry.error) throw retry.error;
    return;
  }
  throw error;
}

export const FUND_MIGRATION_HINT =
  "The database needs a one-time update for the group fund. Run supabase/migrations/20261225_group_fund.sql in the Supabase SQL Editor.";
