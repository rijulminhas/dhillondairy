import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import {
  customerSchedules,
  customers,
  deliveries,
  deliveryItems,
  invoices,
  type SessionDb,
} from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { dec, lineAmount, roundQty, sumMoney, sumQty } from "@/lib/calculations/money";
import { monthRange } from "@/lib/calculations/dates";
import type { MilkType, ResolvedPrice } from "@/lib/calculations/pricing";
import { resolvePricesForDate } from "./pricing.service";
import { assertCustomer, lockCustomer } from "./shared";

export interface SheetRow {
  customerId: string;
  name: string;
  isActive: boolean;
  /** "pending" = nothing recorded yet for this date/session. */
  status: "pending" | "delivered" | "skipped";
  cow: string;
  buffalo: string;
  notes: string;
  scheduled: { cow: string; buffalo: string };
  prices: { cow: ResolvedPrice | null; buffalo: ResolvedPrice | null };
  /** An issued invoice already covers this month — record is read-only. */
  locked: boolean;
}

export interface SheetEntry {
  customerId: string;
  status: "delivered" | "skipped";
  cow: string;
  buffalo: string;
  notes: string;
}

/** True when an issued (non-draft, non-void) invoice covers the delivery date for this customer. */
async function lockedCustomerIds(db: Db, ownerId: string, date: string): Promise<Set<string>> {
  const { start } = monthRange(date.slice(0, 7));
  const rows = await db
    .select({ customerId: invoices.customerId })
    .from(invoices)
    .where(
      and(
        eq(invoices.ownerId, ownerId),
        eq(invoices.periodStart, start),
        eq(invoices.status, "issued"),
      ),
    );
  return new Set(rows.map((r) => r.customerId));
}

export async function getDeliverySheet(
  db: Db,
  ownerId: string,
  date: string,
  session: SessionDb,
): Promise<SheetRow[]> {
  const existing = await db
    .select()
    .from(deliveries)
    .where(
      and(eq(deliveries.ownerId, ownerId), eq(deliveries.deliveryDate, date), eq(deliveries.session, session)),
    );
  const existingIds = existing.map((e) => e.customerId);

  const custs = await db
    .select()
    .from(customers)
    .where(eq(customers.ownerId, ownerId))
    .orderBy(asc(sql`lower(${customers.name})`));
  const rowsCustomers = custs.filter((c) => c.isActive === 1 || existingIds.includes(c.id));
  const ids = rowsCustomers.map((c) => c.id);
  if (ids.length === 0) return [];

  const items = existing.length
    ? await db
        .select()
        .from(deliveryItems)
        .where(inArray(deliveryItems.deliveryId, existing.map((e) => e.id)))
    : [];
  const schedules = await db
    .select()
    .from(customerSchedules)
    .where(and(eq(customerSchedules.ownerId, ownerId), eq(customerSchedules.session, session)));
  const prices = await resolvePricesForDate(db, ownerId, ids, date);
  const locked = await lockedCustomerIds(db, ownerId, date);

  return rowsCustomers.map((c) => {
    const d = existing.find((e) => e.customerId === c.id);
    const its = d ? items.filter((i) => i.deliveryId === d.id) : [];
    const sched = schedules.find((s) => s.customerId === c.id);
    const scheduled = {
      cow: roundQty(sched?.cowQty ?? "0"),
      buffalo: roundQty(sched?.buffaloQty ?? "0"),
    };
    const qty = (m: MilkType) => its.find((i) => i.milkType === m)?.quantity;
    return {
      customerId: c.id,
      name: c.name,
      isActive: c.isActive === 1,
      status: d ? d.status : "pending",
      cow: d ? roundQty(qty("cow") ?? "0") : scheduled.cow,
      buffalo: d ? roundQty(qty("buffalo") ?? "0") : scheduled.buffalo,
      notes: d?.notes ?? "",
      scheduled,
      prices: {
        cow: prices.get(`${c.id}|cow`) ?? null,
        buffalo: prices.get(`${c.id}|buffalo`) ?? null,
      },
      locked: locked.has(c.id),
    };
  });
}

/**
 * Idempotent upsert of a whole delivery sheet inside one transaction.
 * Re-sending the same payload (e.g. a retry after a dropped connection) updates
 * the same rows thanks to the unique (customer, date, session) constraint.
 * The applied rate is snapshotted per item; an existing item keeps its rate.
 */
export async function saveDeliverySheet(
  db: Db,
  ownerId: string,
  date: string,
  session: SessionDb,
  entries: SheetEntry[],
): Promise<{ saved: number }> {
  if (new Set(entries.map((e) => e.customerId)).size !== entries.length) {
    throw new AppError("duplicateEntries");
  }
  return db.transaction(async (tx) => {
    const locked = await lockedCustomerIds(tx, ownerId, date);
    const prices = await resolvePricesForDate(tx, ownerId, entries.map((e) => e.customerId), date);

    for (const e of entries) {
      await lockCustomer(tx, ownerId, e.customerId);
      if (locked.has(e.customerId)) throw new AppError("deliveryLocked");

      const quantities: { milkType: MilkType; qty: string }[] = [];
      if (e.status === "delivered") {
        for (const [milkType, raw] of [["cow", e.cow], ["buffalo", e.buffalo]] as const) {
          const q = roundQty(raw || "0");
          if (dec(q).lt(0) || dec(q).gt(1000)) throw new AppError("invalidQuantity");
          if (dec(q).gt(0)) quantities.push({ milkType, qty: q });
        }
        if (quantities.length === 0) throw new AppError("quantityRequired");
      }

      const [delivery] = await tx
        .insert(deliveries)
        .values({
          ownerId,
          customerId: e.customerId,
          deliveryDate: date,
          session,
          status: e.status,
          notes: e.notes.trim().slice(0, 500),
        })
        .onConflictDoUpdate({
          target: [deliveries.customerId, deliveries.deliveryDate, deliveries.session],
          set: { status: e.status, notes: e.notes.trim().slice(0, 500), updatedAt: new Date() },
        })
        .returning();

      const oldItems = await tx.select().from(deliveryItems).where(eq(deliveryItems.deliveryId, delivery.id));
      await tx.delete(deliveryItems).where(eq(deliveryItems.deliveryId, delivery.id));

      for (const { milkType, qty } of quantities) {
        const kept = oldItems.find((i) => i.milkType === milkType);
        const rate = kept?.rate ?? prices.get(`${e.customerId}|${milkType}`)?.price;
        if (rate === undefined) throw new AppError("priceMissing"); // never assume zero
        await tx.insert(deliveryItems).values({
          deliveryId: delivery.id,
          milkType,
          quantity: qty,
          rate,
          amount: lineAmount(qty, rate),
        });
      }
    }
    return { saved: entries.length };
  });
}

export interface DeliveryHistoryRow {
  id: string;
  date: string;
  session: SessionDb;
  status: "delivered" | "skipped";
  notes: string;
  cowQty: string;
  cowRate: string | null;
  buffaloQty: string;
  buffaloRate: string | null;
  amount: string;
}

export async function getCustomerDeliveries(
  db: Db,
  ownerId: string,
  customerId: string,
  month: string,
): Promise<DeliveryHistoryRow[]> {
  await assertCustomer(db, ownerId, customerId);
  const { start, end } = monthRange(month);
  const ds = await db
    .select()
    .from(deliveries)
    .where(
      and(
        eq(deliveries.ownerId, ownerId),
        eq(deliveries.customerId, customerId),
        sql`${deliveries.deliveryDate} >= ${start} and ${deliveries.deliveryDate} <= ${end}`,
      ),
    )
    .orderBy(asc(deliveries.deliveryDate), asc(deliveries.session));
  if (ds.length === 0) return [];
  const items = await db
    .select()
    .from(deliveryItems)
    .where(inArray(deliveryItems.deliveryId, ds.map((d) => d.id)));
  return ds.map((d) => {
    const its = items.filter((i) => i.deliveryId === d.id);
    const cow = its.find((i) => i.milkType === "cow");
    const buffalo = its.find((i) => i.milkType === "buffalo");
    return {
      id: d.id,
      date: d.deliveryDate,
      session: d.session,
      status: d.status,
      notes: d.notes,
      cowQty: roundQty(cow?.quantity ?? "0"),
      cowRate: cow?.rate ?? null,
      buffaloQty: roundQty(buffalo?.quantity ?? "0"),
      buffaloRate: buffalo?.rate ?? null,
      amount: sumMoney(its.map((i) => i.amount)),
    };
  });
}

export async function dailySummary(db: Db, ownerId: string, date: string) {
  const rows = await db
    .select({
      session: deliveries.session,
      milkType: deliveryItems.milkType,
      qty: sql<string>`coalesce(sum(${deliveryItems.quantity}), 0)`,
      amount: sql<string>`coalesce(sum(${deliveryItems.amount}), 0)`,
    })
    .from(deliveryItems)
    .innerJoin(deliveries, eq(deliveries.id, deliveryItems.deliveryId))
    .where(
      and(eq(deliveries.ownerId, ownerId), eq(deliveries.deliveryDate, date), eq(deliveries.status, "delivered")),
    )
    .groupBy(deliveries.session, deliveryItems.milkType);
  const counts = await db
    .select({
      session: deliveries.session,
      status: deliveries.status,
      n: sql<number>`count(*)::int`,
    })
    .from(deliveries)
    .where(and(eq(deliveries.ownerId, ownerId), eq(deliveries.deliveryDate, date)))
    .groupBy(deliveries.session, deliveries.status);

  const empty = () => ({ cow: "0.000", buffalo: "0.000", delivered: 0, skipped: 0 });
  const out = { morning: empty(), evening: empty() };
  for (const r of rows) out[r.session][r.milkType] = roundQty(r.qty);
  for (const c of counts) out[c.session][c.status] = c.n;
  return {
    ...out,
    totalCow: sumQty([out.morning.cow, out.evening.cow]),
    totalBuffalo: sumQty([out.morning.buffalo, out.evening.buffalo]),
    totalMilk: sumQty([out.morning.cow, out.evening.cow, out.morning.buffalo, out.evening.buffalo]),
  };
}
