import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import { invoices, paymentAllocations, payments } from "@/lib/db/schema";
import { dec, roundMoney, subMoney, sumMoney } from "@/lib/calculations/money";

/**
 * Ledger rules (single source of truth for balances):
 *  - Only ISSUED invoices create receivables.
 *  - An allocation counts only while its payment is ACTIVE and its invoice is ISSUED,
 *    so voiding either side automatically returns the money to the customer's advance credit.
 *  - Advance credit = active payments − their effective allocations. It is never an invoice payment.
 */

export interface InvoiceBalance {
  id: string;
  customerId: string;
  invoiceNumber: string;
  periodStart: string;
  total: string;
  paid: string;
  balance: string;
}

export async function getInvoiceBalances(
  db: Db,
  ownerId: string,
  opts: { customerId?: string; invoiceId?: string; onlyOpen?: boolean } = {},
): Promise<InvoiceBalance[]> {
  const conds = [eq(invoices.ownerId, ownerId), eq(invoices.status, "issued")];
  if (opts.customerId) conds.push(eq(invoices.customerId, opts.customerId));
  if (opts.invoiceId) conds.push(eq(invoices.id, opts.invoiceId));

  const rows = await db
    .select({
      id: invoices.id,
      customerId: invoices.customerId,
      invoiceNumber: invoices.invoiceNumber,
      periodStart: invoices.periodStart,
      total: invoices.total,
      paid: sql<string>`coalesce(sum(${paymentAllocations.amount}) filter (where ${payments.id} is not null), 0)`,
    })
    .from(invoices)
    .leftJoin(paymentAllocations, eq(paymentAllocations.invoiceId, invoices.id))
    .leftJoin(
      payments,
      and(eq(payments.id, paymentAllocations.paymentId), eq(payments.status, "active")),
    )
    .where(and(...conds))
    .groupBy(invoices.id)
    .orderBy(asc(invoices.periodStart), asc(invoices.createdAt));

  const mapped = rows.map((r) => ({
    ...r,
    total: roundMoney(r.total),
    paid: roundMoney(r.paid),
    balance: subMoney(r.total, r.paid),
  }));
  return opts.onlyOpen ? mapped.filter((r) => dec(r.balance).gt(0)) : mapped;
}

export interface PaymentUnallocated {
  id: string;
  customerId: string;
  amount: string;
  allocated: string;
  unallocated: string;
  paidOn: string;
}

export async function getPaymentUnallocated(
  db: Db,
  ownerId: string,
  opts: { customerId?: string; paymentId?: string; onlyOpen?: boolean } = {},
): Promise<PaymentUnallocated[]> {
  const conds = [eq(payments.ownerId, ownerId), eq(payments.status, "active")];
  if (opts.customerId) conds.push(eq(payments.customerId, opts.customerId));
  if (opts.paymentId) conds.push(eq(payments.id, opts.paymentId));

  const rows = await db
    .select({
      id: payments.id,
      customerId: payments.customerId,
      amount: payments.amount,
      paidOn: payments.paidOn,
      allocated: sql<string>`coalesce(sum(${paymentAllocations.amount}) filter (where ${invoices.id} is not null), 0)`,
    })
    .from(payments)
    .leftJoin(paymentAllocations, eq(paymentAllocations.paymentId, payments.id))
    .leftJoin(
      invoices,
      and(eq(invoices.id, paymentAllocations.invoiceId), eq(invoices.status, "issued")),
    )
    .where(and(...conds))
    .groupBy(payments.id)
    .orderBy(asc(payments.paidOn), asc(payments.createdAt));

  const mapped = rows.map((r) => ({
    id: r.id,
    customerId: r.customerId,
    paidOn: r.paidOn,
    amount: roundMoney(r.amount),
    allocated: roundMoney(r.allocated),
    unallocated: subMoney(r.amount, r.allocated),
  }));
  return opts.onlyOpen ? mapped.filter((r) => dec(r.unallocated).gt(0)) : mapped;
}

export interface CustomerBalance {
  invoiced: string;
  paidAgainstInvoices: string;
  outstanding: string;
  advanceCredit: string;
}

export async function getCustomerBalance(db: Db, ownerId: string, customerId: string): Promise<CustomerBalance> {
  const inv = await getInvoiceBalances(db, ownerId, { customerId });
  const pay = await getPaymentUnallocated(db, ownerId, { customerId });
  return {
    invoiced: sumMoney(inv.map((i) => i.total)),
    paidAgainstInvoices: sumMoney(inv.map((i) => i.paid)),
    outstanding: sumMoney(inv.map((i) => i.balance)),
    advanceCredit: sumMoney(pay.map((p) => p.unallocated)),
  };
}

/** Outstanding balance per customer (issued invoices only). */
export async function getOutstandingByCustomer(db: Db, ownerId: string) {
  const inv = await getInvoiceBalances(db, ownerId);
  const byCustomer = new Map<string, string[]>();
  for (const i of inv) byCustomer.set(i.customerId, [...(byCustomer.get(i.customerId) ?? []), i.balance]);
  return [...byCustomer.entries()]
    .map(([customerId, bals]) => ({ customerId, outstanding: sumMoney(bals) }))
    .filter((r) => dec(r.outstanding).gt(0));
}
