import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import { customers, paymentAllocations, payments, type PaymentMethod } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { allocatePayment } from "@/lib/calculations/allocation";
import { dec, roundMoney } from "@/lib/calculations/money";
import { getInvoiceBalances, getPaymentUnallocated } from "./ledger.service";
import { lockCustomer } from "./shared";

export interface PaymentInput {
  customerId: string;
  amount: string;
  method: PaymentMethod;
  paidOn: string;
  notes: string;
  /** Optional: serve this invoice first; remainder goes oldest-first, then advance credit. */
  invoiceId?: string | null;
}

/**
 * Applies any unallocated (advance) credit of a customer to their open issued invoices,
 * oldest first. Runs inside the caller's transaction. Safe to call repeatedly.
 */
export async function applyCredit(tx: Db, ownerId: string, customerId: string, preferredInvoiceId?: string | null) {
  const credits = await getPaymentUnallocated(tx, ownerId, { customerId, onlyOpen: true });
  for (const credit of credits) {
    const open = await getInvoiceBalances(tx, ownerId, { customerId, onlyOpen: true });
    if (open.length === 0) return;
    const { allocations } = allocatePayment(
      credit.unallocated,
      open.map((o) => ({ id: o.id, sortKey: `${o.periodStart}|${o.invoiceNumber}`, balance: o.balance })),
      preferredInvoiceId,
    );
    for (const a of allocations) {
      await tx.insert(paymentAllocations).values({ paymentId: credit.id, invoiceId: a.invoiceId, amount: a.amount });
    }
  }
}

export async function recordPayment(db: Db, ownerId: string, input: PaymentInput) {
  const amount = roundMoney(input.amount);
  if (!dec(amount).gt(0)) throw new AppError("amountPositive");
  return db.transaction(async (tx) => {
    await lockCustomer(tx, ownerId, input.customerId);
    const [payment] = await tx
      .insert(payments)
      .values({
        ownerId,
        customerId: input.customerId,
        amount,
        method: input.method,
        paidOn: input.paidOn,
        notes: input.notes.trim().slice(0, 500),
      })
      .returning();
    await applyCredit(tx, ownerId, input.customerId, input.invoiceId);
    const [after] = await getPaymentUnallocated(tx, ownerId, { paymentId: payment.id });
    return { payment, advanceKept: after?.unallocated ?? "0.00" };
  });
}

/** Voiding keeps the record; its allocations stop counting and the invoices re-open. */
export async function voidPayment(db: Db, ownerId: string, paymentId: string, reason: string) {
  await db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.id, paymentId), eq(payments.ownerId, ownerId)));
    if (!p) throw new AppError("paymentNotFound");
    if (p.status === "void") throw new AppError("alreadyVoid");
    await lockCustomer(tx, ownerId, p.customerId);
    await tx.update(payments).set({ status: "void", voidReason: reason.trim() }).where(eq(payments.id, paymentId));
    // Freed credit from other payments may now settle invoices this payment had covered.
    await applyCredit(tx, ownerId, p.customerId);
  });
}

export async function listPayments(
  db: Db,
  ownerId: string,
  opts: { customerId?: string; month?: string; limit?: number } = {},
) {
  const conds = [eq(payments.ownerId, ownerId)];
  if (opts.customerId) conds.push(eq(payments.customerId, opts.customerId));
  if (opts.month) conds.push(sql`to_char(${payments.paidOn}, 'YYYY-MM') = ${opts.month}`);
  const rows = await db
    .select({
      id: payments.id,
      customerId: payments.customerId,
      customerName: customers.name,
      amount: payments.amount,
      method: payments.method,
      paidOn: payments.paidOn,
      notes: payments.notes,
      status: payments.status,
      voidReason: payments.voidReason,
    })
    .from(payments)
    .innerJoin(customers, eq(customers.id, payments.customerId))
    .where(and(...conds))
    .orderBy(desc(payments.paidOn), desc(payments.createdAt))
    .limit(opts.limit ?? 200);
  const un = await getPaymentUnallocated(db, ownerId, opts.customerId ? { customerId: opts.customerId } : {});
  const unMap = new Map(un.map((u) => [u.id, u.unallocated]));
  return rows.map((r) => ({ ...r, amount: roundMoney(r.amount), unallocated: unMap.get(r.id) ?? "0.00" }));
}
