import { and, eq } from "drizzle-orm";
import { AppError } from "@/lib/errors";
import type { Db } from "@/lib/db/types";
import { customers } from "@/lib/db/schema";

/** Every customer reference from the browser is re-verified against the authenticated owner. */
export async function assertCustomer(db: Db, ownerId: string, customerId: string) {
  const [row] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, customerId), eq(customers.ownerId, ownerId)));
  if (!row) throw new AppError("customerNotFound");
  return row;
}

/** Row-lock a customer so concurrent financial operations for them serialise. */
export async function lockCustomer(tx: Db, ownerId: string, customerId: string) {
  const [row] = await tx
    .select()
    .from(customers)
    .where(and(eq(customers.id, customerId), eq(customers.ownerId, ownerId)))
    .for("update");
  if (!row) throw new AppError("customerNotFound");
  return row;
}
