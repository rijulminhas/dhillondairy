import { dec, lineAmount, roundMoney, roundQty, sumMoney } from "./money";
import type { MilkType } from "./pricing";

export interface BillableItem {
  milkType: MilkType;
  quantity: string;
  rate: string;
}

export interface InvoiceLine {
  milkType: MilkType;
  quantity: string;
  rate: string;
  amount: string;
}

/**
 * Groups delivered items by (milk type, rate). Deliveries at different rates in
 * the same month therefore produce separate invoice lines. The amount of each
 * line is the sum of the per-delivery rounded amounts so that the invoice always
 * reconciles with the delivery records.
 */
export function buildInvoiceLines(items: BillableItem[]): InvoiceLine[] {
  const groups = new Map<
    string,
    { milkType: MilkType; rate: string; qty: ReturnType<typeof dec>; amounts: string[] }
  >();
  for (const item of items) {
    if (!dec(item.quantity).gt(0)) continue;
    const rate = roundMoney(item.rate);
    const key = `${item.milkType}|${rate}`;
    let g = groups.get(key);
    if (!g) {
      g = { milkType: item.milkType, rate, qty: dec(0), amounts: [] };
      groups.set(key, g);
    }
    g.qty = g.qty.plus(dec(item.quantity));
    g.amounts.push(lineAmount(item.quantity, rate));
  }
  return [...groups.values()]
    .sort((a, b) =>
      a.milkType === b.milkType
        ? dec(a.rate).comparedTo(dec(b.rate))
        : a.milkType === "cow"
          ? -1
          : 1,
    )
    .map((g) => ({
      milkType: g.milkType,
      quantity: roundQty(g.qty),
      rate: g.rate,
      amount: sumMoney(g.amounts),
    }));
}

export interface InvoiceTotals {
  subtotal: string;
  adjustmentsTotal: string;
  total: string;
}

/** Adjustments are signed (negative = discount). Total may not go below zero. */
export function computeInvoiceTotals(
  lines: { amount: string }[],
  adjustments: { amount: string }[],
): InvoiceTotals {
  const subtotal = sumMoney(lines.map((l) => l.amount));
  const adjustmentsTotal = sumMoney(adjustments.map((a) => a.amount));
  const total = roundMoney(dec(subtotal).plus(dec(adjustmentsTotal)));
  if (dec(total).lt(0)) throw new Error("INVOICE_TOTAL_NEGATIVE");
  return { subtotal, adjustmentsTotal, total };
}

export function formatInvoiceNumber(sequence: number): string {
  return `DD-${String(sequence).padStart(5, "0")}`;
}
