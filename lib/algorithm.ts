export interface Member {
  id: string;
  name: string;
}

export interface Split {
  memberId: string;
  amountOwed: number;
}

export interface Expense {
  id: string;
  payerMemberId: string;
  amount: number;
  splits: Split[];
}

export interface PaymentRecord {
  payer_id: string;
  receiver_id: string;
  amount: number;
}

export interface Settlement {
  debtorId: string;
  creditorId: string;
  amount: number;
}

/**
 * Net position per member, in centavos: positive means the group owes them,
 * negative means they owe the group. Always sums to zero.
 */
function netCents(members: Member[], expenses: Expense[], payments: PaymentRecord[]): Map<string, number> {
  const net = new Map<string, number>(members.map((m) => [m.id, 0]));
  const add = (id: string, cents: number) => net.set(id, (net.get(id) ?? 0) + cents);

  for (const expense of expenses) {
    add(expense.payerMemberId, Math.round(expense.amount * 100));
    for (const split of expense.splits) add(split.memberId, -Math.round(split.amountOwed * 100));
  }
  for (const p of payments) {
    const cents = Math.round(Number(p.amount) * 100);
    add(p.payer_id, cents);
    add(p.receiver_id, -cents);
  }
  return net;
}

/** Net balance per member in pesos: positive is owed to them, negative they owe. */
export function computeBalances(
  members: Member[],
  expenses: Expense[],
  payments: PaymentRecord[] = []
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const [id, cents] of netCents(members, expenses, payments)) balances[id] = cents / 100;
  return balances;
}

/**
 * The fewest transfers (greedy, largest first) that bring everyone to zero.
 * Works in whole centavos so rounding never leaves a phantom ₱0.01 debt.
 */
export function computeSettlements(
  members: Member[],
  expenses: Expense[],
  payments: PaymentRecord[] = []
): Settlement[] {
  const debtors: { id: string; cents: number }[] = [];
  const creditors: { id: string; cents: number }[] = [];

  // Ignore a single stray centavo: older entries split ₱100 three ways as
  // 3 × 33.33, and that leftover shouldn't show up as a debt.
  for (const [id, cents] of netCents(members, expenses, payments)) {
    if (cents < -1) debtors.push({ id, cents: -cents });
    else if (cents > 1) creditors.push({ id, cents });
  }

  debtors.sort((a, b) => b.cents - a.cents);
  creditors.sort((a, b) => b.cents - a.cents);

  const settlements: Settlement[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const transfer = Math.min(debtors[d].cents, creditors[c].cents);
    settlements.push({ debtorId: debtors[d].id, creditorId: creditors[c].id, amount: transfer / 100 });
    debtors[d].cents -= transfer;
    creditors[c].cents -= transfer;
    if (debtors[d].cents === 0) d++;
    if (creditors[c].cents === 0) c++;
  }
  return settlements;
}
