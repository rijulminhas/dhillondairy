import { and, asc, eq, inArray, lte } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import { customerRates, milkPrices } from "@/lib/db/schema";
import { resolvePrice, type CustomerRateRow, type GlobalPriceRow, type MilkType, type ResolvedPrice } from "@/lib/calculations/pricing";
import { roundMoney } from "@/lib/calculations/money";
import { assertCustomer } from "./shared";

export async function listGlobalPrices(db: Db, ownerId: string): Promise<GlobalPriceRow[]> {
  const rows = await db
    .select()
    .from(milkPrices)
    .where(eq(milkPrices.ownerId, ownerId))
    .orderBy(asc(milkPrices.effectiveFrom));
  return rows.map((r) => ({ milkType: r.milkType, price: r.price, effectiveFrom: r.effectiveFrom }));
}

export async function listCustomerRates(
  db: Db,
  ownerId: string,
  customerIds?: string[],
): Promise<CustomerRateRow[]> {
  if (customerIds && customerIds.length === 0) return [];
  const rows = await db
    .select()
    .from(customerRates)
    .where(
      customerIds
        ? and(eq(customerRates.ownerId, ownerId), inArray(customerRates.customerId, customerIds))
        : eq(customerRates.ownerId, ownerId),
    )
    .orderBy(asc(customerRates.effectiveFrom));
  return rows.map((r) => ({
    customerId: r.customerId,
    milkType: r.milkType,
    price: r.price,
    effectiveFrom: r.effectiveFrom,
  }));
}

/** Appends (or same-day replaces) a global default price. Past deliveries keep their snapshot rate. */
export async function setGlobalPrice(
  db: Db,
  ownerId: string,
  milkType: MilkType,
  price: string,
  effectiveFrom: string,
) {
  const p = roundMoney(price);
  await db
    .insert(milkPrices)
    .values({ ownerId, milkType, price: p, effectiveFrom })
    .onConflictDoUpdate({
      target: [milkPrices.ownerId, milkPrices.milkType, milkPrices.effectiveFrom],
      set: { price: p },
    });
}

/** price = null removes the override from `effectiveFrom` (customer returns to the global default). */
export async function setCustomerRate(
  db: Db,
  ownerId: string,
  customerId: string,
  milkType: MilkType,
  price: string | null,
  effectiveFrom: string,
) {
  await assertCustomer(db, ownerId, customerId);
  const p = price === null ? null : roundMoney(price);
  await db
    .insert(customerRates)
    .values({ ownerId, customerId, milkType, price: p, effectiveFrom })
    .onConflictDoUpdate({
      target: [customerRates.customerId, customerRates.milkType, customerRates.effectiveFrom],
      set: { price: p },
    });
}

export type PriceMap = Map<string, ResolvedPrice | null>; // key: `${customerId}|${milkType}`

/** Resolves the applicable price for many customers on one date with two queries. */
export async function resolvePricesForDate(
  db: Db,
  ownerId: string,
  customerIds: string[],
  date: string,
): Promise<PriceMap> {
  const globalPrices = await db
    .select()
    .from(milkPrices)
    .where(and(eq(milkPrices.ownerId, ownerId), lte(milkPrices.effectiveFrom, date)));
  const rates = await listCustomerRates(db, ownerId, customerIds);
  const g: GlobalPriceRow[] = globalPrices.map((r) => ({
    milkType: r.milkType,
    price: r.price,
    effectiveFrom: r.effectiveFrom,
  }));
  const map: PriceMap = new Map();
  for (const customerId of customerIds) {
    for (const milkType of ["cow", "buffalo"] as const) {
      map.set(
        `${customerId}|${milkType}`,
        resolvePrice({ date, milkType, customerId, globalPrices: g, customerRates: rates }),
      );
    }
  }
  return map;
}

/** Current prices for a customer's profile page, flagged default/custom. */
export async function currentPricesForCustomer(
  db: Db,
  ownerId: string,
  customerId: string,
  date: string,
) {
  const map = await resolvePricesForDate(db, ownerId, [customerId], date);
  return {
    cow: map.get(`${customerId}|cow`) ?? null,
    buffalo: map.get(`${customerId}|buffalo`) ?? null,
  };
}

/** Global default prices in force on `date` (no customer override involved). */
export async function currentGlobalPrices(db: Db, ownerId: string, date: string) {
  const rows = await listGlobalPrices(db, ownerId);
  const pick = (milkType: MilkType) =>
    resolvePrice({ date, milkType, customerId: "", globalPrices: rows, customerRates: [] })?.price ?? null;
  return { cow: pick("cow"), buffalo: pick("buffalo") };
}
