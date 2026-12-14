import { cmpDate } from "./dates";

export type MilkType = "cow" | "buffalo";

export interface GlobalPriceRow {
  milkType: MilkType;
  price: string;
  effectiveFrom: string; // YYYY-MM-DD
}

export interface CustomerRateRow {
  customerId: string;
  milkType: MilkType;
  /** null = override removed, customer is back on the global default. */
  price: string | null;
  effectiveFrom: string;
}

export interface ResolvedPrice {
  price: string;
  source: "custom" | "default";
}

function latestOnOrBefore<T extends { effectiveFrom: string }>(
  rows: T[],
  date: string,
): T | undefined {
  let best: T | undefined;
  for (const row of rows) {
    if (cmpDate(row.effectiveFrom, date) > 0) continue;
    if (!best || cmpDate(row.effectiveFrom, best.effectiveFrom) >= 0) best = row;
  }
  return best;
}

/**
 * Pricing hierarchy (CLAUDE.md §4.3):
 *  1. customer-specific price in force on `date`
 *  2. otherwise global default in force on `date`
 *  3. otherwise null — the caller must refuse to save; never assume zero.
 */
export function resolvePrice(args: {
  date: string;
  milkType: MilkType;
  customerId: string;
  globalPrices: GlobalPriceRow[];
  customerRates: CustomerRateRow[];
}): ResolvedPrice | null {
  const { date, milkType, customerId, globalPrices, customerRates } = args;

  const custom = latestOnOrBefore(
    customerRates.filter((r) => r.customerId === customerId && r.milkType === milkType),
    date,
  );
  if (custom && custom.price !== null) {
    return { price: custom.price, source: "custom" };
  }

  const def = latestOnOrBefore(
    globalPrices.filter((r) => r.milkType === milkType),
    date,
  );
  if (def) return { price: def.price, source: "default" };
  return null;
}
