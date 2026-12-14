import { cmpMoney, dec, roundMoney, subMoney } from "./money";

export interface OpenInvoice {
  id: string;
  /** Used for oldest-first ordering (ISO date or timestamp string). */
  sortKey: string;
  balance: string; // total − already allocated, > 0
}

export interface Allocation {
  invoiceId: string;
  amount: string;
}

export interface AllocationResult {
  allocations: Allocation[];
  /** Remainder that stays as unallocated advance credit. */
  unallocated: string;
}

/**
 * Allocates `available` across open invoices of ONE customer, oldest first.
 * `preferredInvoiceId` (if it is open) is served first. An invoice is never
 * allocated more than its balance — over-allocation is impossible by design.
 */
export function allocatePayment(
  available: string,
  openInvoices: OpenInvoice[],
  preferredInvoiceId?: string | null,
): AllocationResult {
  let remaining = roundMoney(available);
  if (dec(remaining).lt(0)) throw new Error("NEGATIVE_AMOUNT");

  const ordered = [...openInvoices]
    .filter((i) => dec(i.balance).gt(0))
    .sort((a, b) =>
      a.id === preferredInvoiceId
        ? -1
        : b.id === preferredInvoiceId
          ? 1
          : a.sortKey < b.sortKey
            ? -1
            : a.sortKey > b.sortKey
              ? 1
              : 0,
    );

  const allocations: Allocation[] = [];
  for (const inv of ordered) {
    if (cmpMoney(remaining, 0) <= 0) break;
    const amount = cmpMoney(remaining, inv.balance) < 0 ? remaining : inv.balance;
    allocations.push({ invoiceId: inv.id, amount: roundMoney(amount) });
    remaining = subMoney(remaining, amount);
  }
  return { allocations, unallocated: remaining };
}

/** Validates explicit allocations against invoice balances and payment amount. */
export function validateAllocations(
  paymentAmount: string,
  allocations: Allocation[],
  balances: Map<string, string>,
): void {
  let total = dec(0);
  for (const a of allocations) {
    const bal = balances.get(a.invoiceId);
    if (bal === undefined) throw new Error("ALLOCATION_INVOICE_NOT_OPEN");
    if (!dec(a.amount).gt(0)) throw new Error("ALLOCATION_NOT_POSITIVE");
    if (dec(a.amount).gt(dec(bal))) throw new Error("ALLOCATION_EXCEEDS_BALANCE");
    total = total.plus(dec(a.amount));
  }
  if (total.gt(dec(paymentAmount))) throw new Error("ALLOCATION_EXCEEDS_PAYMENT");
}
