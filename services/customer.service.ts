import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import { customerSchedules, customers, type SessionDb } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { roundQty } from "@/lib/calculations/money";

export interface CustomerInput {
  name: string;
  phone: string;
  address: string;
  notes: string;
}

export async function listCustomers(
  db: Db,
  ownerId: string,
  opts: { search?: string; status?: "active" | "inactive" | "all" } = {},
) {
  const conds = [eq(customers.ownerId, ownerId)];
  if (opts.status === "active") conds.push(eq(customers.isActive, 1));
  if (opts.status === "inactive") conds.push(eq(customers.isActive, 0));
  const q = opts.search?.trim();
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    conds.push(or(ilike(customers.name, like), ilike(customers.phone, like))!);
  }
  return db.select().from(customers).where(and(...conds)).orderBy(asc(sql`lower(${customers.name})`));
}

export async function getCustomer(db: Db, ownerId: string, id: string) {
  const [row] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, id), eq(customers.ownerId, ownerId)));
  return row ?? null;
}

export async function createCustomer(db: Db, ownerId: string, input: CustomerInput) {
  const [row] = await db.insert(customers).values({ ownerId, ...input }).returning();
  return row;
}

export async function updateCustomer(db: Db, ownerId: string, id: string, input: CustomerInput) {
  const [row] = await db
    .update(customers)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(customers.id, id), eq(customers.ownerId, ownerId)))
    .returning();
  if (!row) throw new AppError("customerNotFound");
  return row;
}

/** Customers are never deleted — deactivation keeps invoices and delivery history intact. */
export async function setCustomerActive(db: Db, ownerId: string, id: string, active: boolean) {
  const [row] = await db
    .update(customers)
    .set({ isActive: active ? 1 : 0, updatedAt: new Date() })
    .where(and(eq(customers.id, id), eq(customers.ownerId, ownerId)))
    .returning();
  if (!row) throw new AppError("customerNotFound");
  return row;
}

export async function getSchedules(db: Db, ownerId: string, customerId: string) {
  const rows = await db
    .select()
    .from(customerSchedules)
    .where(and(eq(customerSchedules.ownerId, ownerId), eq(customerSchedules.customerId, customerId)));
  const out: Record<SessionDb, { cow: string; buffalo: string }> = {
    morning: { cow: "0.000", buffalo: "0.000" },
    evening: { cow: "0.000", buffalo: "0.000" },
  };
  for (const r of rows) out[r.session] = { cow: roundQty(r.cowQty), buffalo: roundQty(r.buffaloQty) };
  return out;
}

export async function setSchedule(
  db: Db,
  ownerId: string,
  customerId: string,
  session: SessionDb,
  cow: string,
  buffalo: string,
) {
  const c = await getCustomer(db, ownerId, customerId);
  if (!c) throw new AppError("customerNotFound");
  const cowQty = roundQty(cow);
  const buffaloQty = roundQty(buffalo);
  await db
    .insert(customerSchedules)
    .values({ ownerId, customerId, session, cowQty, buffaloQty })
    .onConflictDoUpdate({
      target: [customerSchedules.customerId, customerSchedules.session],
      set: { cowQty, buffaloQty, updatedAt: new Date() },
    });
}
