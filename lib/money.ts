const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₱1,234.50 */
export function formatPeso(amount: number): string {
  return pesoFormatter.format(roundMoney(amount));
}

/** Round to whole centavos, avoiding float drift such as 0.1 + 0.2. */
export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/** Parse what someone typed into an amount field; NaN if it isn't a number. */
export function parseAmount(value: string): number {
  const cleaned = value.replace(/[,\s₱]/g, "");
  if (!cleaned) return NaN;
  return roundMoney(Number(cleaned));
}

/**
 * Split a total evenly, in whole centavos, so the shares always add up to the
 * total: ₱100 between 3 is 33.34 + 33.33 + 33.33, never 99.99.
 */
export function splitEvenly(total: number, memberIds: string[]): Record<string, number> {
  const shares: Record<string, number> = {};
  if (memberIds.length === 0) return shares;
  const totalCents = Math.round(total * 100);
  const base = Math.floor(totalCents / memberIds.length);
  let remainder = totalCents - base * memberIds.length;
  for (const id of memberIds) {
    const cents = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    shares[id] = cents / 100;
  }
  return shares;
}
