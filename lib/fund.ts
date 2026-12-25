// Pure calculations for balances and the group fund (no database access).
import type { Expense } from "./algorithm";
import type { TabEntry, TabPayment } from "./tab-data";

/**
 * Income is money the collector holds on everyone's behalf, so for balances it
 * is an expense in reverse: the collector owes it, the sharers are owed it.
 */
export function toBalanceEntries(entries: TabEntry[]): Expense[] {
  return entries.map((e) =>
    e.is_income
      ? {
          id: e.id,
          payerMemberId: e.payerMemberId,
          amount: -e.amount,
          splits: e.splits.map((s) => ({ memberId: s.memberId, amountOwed: -s.amountOwed })),
        }
      : e
  );
}

/** Contributions into the fund. Older untyped payments to the holder count too. */
export function isContribution(p: TabPayment, holderId: string | null): boolean {
  if (!holderId || p.receiver_id !== holderId) return false;
  return p.kind === "contribution" || p.kind === null;
}

export interface FundSummary {
  collected: number;
  income: number;
  spent: number;
  returned: number;
  /** Cash the holder should still have for the group. */
  balance: number;
}

/** What has gone into and out of the holder's hands for the group. */
export function computeFund(holderId: string | null, entries: TabEntry[], payments: TabPayment[]): FundSummary {
  const sum = (values: number[]) => Math.round(values.reduce((a, b) => a + b * 100, 0)) / 100;
  if (!holderId) return { collected: 0, income: 0, spent: 0, returned: 0, balance: 0 };

  const collected = sum(payments.filter((p) => isContribution(p, holderId)).map((p) => p.amount));
  // A holder adding their own money is a contribution, not money going back out.
  const returned = sum(
    payments.filter((p) => p.payer_id === holderId && p.receiver_id !== holderId).map((p) => p.amount)
  );
  const fromHolder = entries.filter((e) => e.payerMemberId === holderId);
  const spent = sum(fromHolder.filter((e) => !e.is_income).map((e) => e.amount));
  const income = sum(fromHolder.filter((e) => e.is_income).map((e) => e.amount));

  return { collected, income, spent, returned, balance: sum([collected, income, -spent, -returned]) };
}
