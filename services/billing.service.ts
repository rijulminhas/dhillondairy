import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import {
  customers,
  deliveries,
  deliveryItems,
  dairySettings,
  invoiceItems,
  invoices,
} from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { buildInvoiceLines, computeInvoiceTotals, formatInvoiceNumber, type InvoiceLine } from "@/lib/calculations/billing";
import { dec, roundMoney } from "@/lib/calculations/money";
import { monthRange } from "@/lib/calculations/dates";
import { assertCustomer, lockCustomer } from "./shared";
import { applyCredit } from "./payment.service";
import { getInvoiceBalances } from "./ledger.service";

/** Delivered items of one customer inside the calendar month, as billing input. Skipped deliveries have no items. */
async function billableLines(db: Db, ownerId: string, customerId: string, month: string): Promise<InvoiceLine[]> {
  const { start, end } = monthRange(month);
  const rows = await db
    .select({ milkType: deliveryItems.milkType, quantity: deliveryItems.quantity, rate: deliveryItems.rate })
    .from(deliveryItems)
    .innerJoin(deliveries, eq(deliveries.id, deliveryItems.deliveryId))
    .where(
      and(
        eq(deliveries.ownerId, ownerId),
        eq(deliveries.customerId, customerId),
        eq(deliveries.status, "delivered"),
        sql`${deliveries.deliveryDate} >= ${start} and ${deliveries.deliveryDate} <= ${end}`,
      ),
    );
  return buildInvoiceLines(rows);
}

export interface BillingPreviewRow {
  customerId: string;
  name: string;
  isActive: boolean;
  lines: InvoiceLine[];
  subtotal: string;
  existingInvoiceId: string | null;
  existingStatus: "draft" | "issued" | null;
}

/** Preview: what would be billed for each customer, without writing anything. */
export async function previewMonth(db: Db, ownerId: string, month: string): Promise<BillingPreviewRow[]> {
  const { start } = monthRange(month);
  const custs = await db.select().from(customers).where(eq(customers.ownerId, ownerId)).orderBy(asc(sql`lower(${customers.name})`));
  const existing = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.ownerId, ownerId), eq(invoices.periodStart, start), sql`${invoices.status} <> 'void'`));
  const out: BillingPreviewRow[] = [];
  for (const c of custs) {
    const lines = await billableLines(db, ownerId, c.id, month);
    const inv = existing.find((i) => i.customerId === c.id);
    if (lines.length === 0 && !inv) continue;
    out.push({
      customerId: c.id,
      name: c.name,
      isActive: c.isActive === 1,
      lines,
      subtotal: computeInvoiceTotals(lines, []).subtotal,
      existingInvoiceId: inv?.id ?? null,
      existingStatus: (inv?.status as "draft" | "issued" | undefined) ?? null,
    });
  }
  return out;
}

async function writeLines(tx: Db, invoiceId: string, lines: InvoiceLine[]) {
  await tx.delete(invoiceItems).where(and(eq(invoiceItems.invoiceId, invoiceId), eq(invoiceItems.kind, "milk")));
  for (const l of lines) {
    await tx.insert(invoiceItems).values({
      invoiceId,
      kind: "milk",
      description: l.milkType,
      milkType: l.milkType,
      quantity: l.quantity,
      rate: l.rate,
      amount: l.amount,
    });
  }
}

async function recalcTotals(tx: Db, invoiceId: string) {
  const items = await tx.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
  const totals = computeInvoiceTotals(
    items.filter((i) => i.kind === "milk"),
    items.filter((i) => i.kind === "adjustment"),
  );
  await tx.update(invoices).set({ ...totals, updatedAt: new Date() }).where(eq(invoices.id, invoiceId));
  return totals;
}

async function nextInvoiceNumber(tx: Db, ownerId: string): Promise<string> {
  // Atomic counter increment — the row lock serialises concurrent generation.
  const [row] = await tx
    .update(dairySettings)
    .set({ nextInvoiceNumber: sql`${dairySettings.nextInvoiceNumber} + 1` })
    .where(eq(dairySettings.ownerId, ownerId))
    .returning({ n: dairySettings.nextInvoiceNumber });
  if (!row) throw new AppError("settingsMissing");
  return formatInvoiceNumber(row.n - 1);
}

/**
 * Creates (or refreshes) the DRAFT invoice for a customer-month. Idempotent:
 * a second call refreshes the draft instead of creating a duplicate, and an
 * issued invoice is never touched (AppError invoiceExists).
 */
export async function generateInvoice(db: Db, ownerId: string, customerId: string, month: string) {
  const { start, end } = monthRange(month);
  return db.transaction(async (tx) => {
    await lockCustomer(tx, ownerId, customerId);
    const lines = await billableLines(tx, ownerId, customerId, month);
    const [existing] = await tx
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.ownerId, ownerId),
          eq(invoices.customerId, customerId),
          eq(invoices.periodStart, start),
          sql`${invoices.status} <> 'void'`,
        ),
      );
    if (existing && existing.status !== "draft") throw new AppError("invoiceExists");
    if (lines.length === 0 && !existing) throw new AppError("noDeliveries");

    let invoiceId = existing?.id;
    if (!invoiceId) {
      const invoiceNumber = await nextInvoiceNumber(tx, ownerId);
      const [created] = await tx
        .insert(invoices)
        .values({ ownerId, customerId, invoiceNumber, periodStart: start, periodEnd: end, status: "draft" })
        .returning();
      invoiceId = created.id;
    }
    await writeLines(tx, invoiceId, lines);
    await recalcTotals(tx, invoiceId);
    return invoiceId;
  });
}

export async function generateAllInvoices(db: Db, ownerId: string, month: string) {
  const preview = await previewMonth(db, ownerId, month);
  let created = 0;
  let skipped = 0;
  for (const row of preview) {
    if (row.existingStatus === "issued" || row.lines.length === 0) {
      skipped++;
      continue;
    }
    await generateInvoice(db, ownerId, row.customerId, month);
    created++;
  }
  return { created, skipped };
}

async function getOwnedInvoice(tx: Db, ownerId: string, invoiceId: string) {
  const [inv] = await tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.ownerId, ownerId)));
  if (!inv) throw new AppError("invoiceNotFound");
  return inv;
}

export async function addAdjustment(db: Db, ownerId: string, invoiceId: string, amount: string, reason: string) {
  const amt = roundMoney(amount);
  if (dec(amt).isZero()) throw new AppError("amountNonZero");
  if (!reason.trim()) throw new AppError("reasonRequired");
  return db.transaction(async (tx) => {
    const inv = await getOwnedInvoice(tx, ownerId, invoiceId);
    if (inv.status !== "draft") throw new AppError("invoiceImmutable"); // issued invoices are immutable
    await tx.insert(invoiceItems).values({ invoiceId, kind: "adjustment", description: reason.trim().slice(0, 200), amount: amt });
    try {
      return await recalcTotals(tx, invoiceId);
    } catch {
      throw new AppError("invoiceTotalNegative");
    }
  });
}

export async function removeAdjustment(db: Db, ownerId: string, invoiceId: string, itemId: string) {
  return db.transaction(async (tx) => {
    const inv = await getOwnedInvoice(tx, ownerId, invoiceId);
    if (inv.status !== "draft") throw new AppError("invoiceImmutable");
    await tx
      .delete(invoiceItems)
      .where(and(eq(invoiceItems.id, itemId), eq(invoiceItems.invoiceId, invoiceId), eq(invoiceItems.kind, "adjustment")));
    return recalcTotals(tx, invoiceId);
  });
}

/** Draft → Issued. From here the invoice is a frozen snapshot; advance credit is applied automatically. */
export async function issueInvoice(db: Db, ownerId: string, invoiceId: string) {
  await db.transaction(async (tx) => {
    const inv = await getOwnedInvoice(tx, ownerId, invoiceId);
    await lockCustomer(tx, ownerId, inv.customerId);
    if (inv.status !== "draft") throw new AppError("invoiceNotDraft");
    // Final refresh so the snapshot reflects the latest deliveries.
    const lines = await billableLines(tx, ownerId, inv.customerId, inv.periodStart.slice(0, 7));
    await writeLines(tx, invoiceId, lines);
    const totals = await recalcTotals(tx, invoiceId);
    if (lines.length === 0 && dec(totals.total).lte(0)) throw new AppError("noDeliveries");
    await tx.update(invoices).set({ status: "issued", issuedAt: new Date() }).where(eq(invoices.id, invoiceId));
    await applyCredit(tx, ownerId, inv.customerId);
  });
}

export async function voidInvoice(db: Db, ownerId: string, invoiceId: string, reason: string) {
  if (!reason.trim()) throw new AppError("reasonRequired");
  await db.transaction(async (tx) => {
    const inv = await getOwnedInvoice(tx, ownerId, invoiceId);
    await lockCustomer(tx, ownerId, inv.customerId);
    if (inv.status === "void") throw new AppError("alreadyVoid");
    await tx
      .update(invoices)
      .set({ status: "void", voidedAt: new Date(), voidReason: reason.trim(), updatedAt: new Date() })
      .where(eq(invoices.id, invoiceId));
    // Payments allocated to this invoice become advance credit (allocations no longer count); re-apply elsewhere.
    await applyCredit(tx, ownerId, inv.customerId);
  });
}

export async function getInvoiceDetail(db: Db, ownerId: string, invoiceId: string) {
  const inv = await getOwnedInvoice(db, ownerId, invoiceId);
  const customer = await assertCustomer(db, ownerId, inv.customerId);
  const items = await db
    .select()
    .from(invoiceItems)
    .where(eq(invoiceItems.invoiceId, invoiceId))
    .orderBy(asc(invoiceItems.kind), asc(invoiceItems.milkType), asc(invoiceItems.rate), asc(invoiceItems.createdAt));
  const [bal] = inv.status === "issued" ? await getInvoiceBalances(db, ownerId, { invoiceId }) : [];
  return {
    invoice: inv,
    customer,
    items,
    paid: bal?.paid ?? "0.00",
    balance: inv.status === "issued" ? (bal?.balance ?? inv.total) : inv.total,
  };
}

export async function listInvoices(db: Db, ownerId: string, opts: { month?: string; customerId?: string } = {}) {
  const conds = [eq(invoices.ownerId, ownerId)];
  if (opts.month) conds.push(eq(invoices.periodStart, monthRange(opts.month).start));
  if (opts.customerId) conds.push(eq(invoices.customerId, opts.customerId));
  const rows = await db
    .select({
      id: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      customerId: invoices.customerId,
      customerName: customers.name,
      periodStart: invoices.periodStart,
      periodEnd: invoices.periodEnd,
      status: invoices.status,
      total: invoices.total,
    })
    .from(invoices)
    .innerJoin(customers, eq(customers.id, invoices.customerId))
    .where(and(...conds))
    .orderBy(desc(invoices.periodStart), desc(invoices.invoiceNumber));
  const issuedIds = rows.filter((r) => r.status === "issued").map((r) => r.id);
  const bals = issuedIds.length ? await getInvoiceBalances(db, ownerId, opts.customerId ? { customerId: opts.customerId } : {}) : [];
  const map = new Map(bals.map((b) => [b.id, b]));
  return rows.map((r) => ({
    ...r,
    total: roundMoney(r.total),
    paid: map.get(r.id)?.paid ?? "0.00",
    balance: r.status === "issued" ? (map.get(r.id)?.balance ?? roundMoney(r.total)) : "0.00",
  }));
}

