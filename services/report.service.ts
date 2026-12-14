import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import { customers, deliveries, deliveryItems, expenses, invoices, payments } from "@/lib/db/schema";
import { dec, roundMoney, roundQty, subMoney, sumMoney, sumQty } from "@/lib/calculations/money";
import { daysInMonth, monthRange, shiftMonth } from "@/lib/calculations/dates";
import { dailySummary } from "./delivery.service";
import { getOutstandingByCustomer } from "./ledger.service";
import { monthlyExpenseSummary } from "./expense.service";

/** Revenue figures are split on purpose: invoiced (accrual) vs collected (cash received). */

async function sumPayments(db: Db, ownerId: string, start: string, end: string) {
  const [r] = await db
    .select({ t: sql<string>`coalesce(sum(${payments.amount}), 0)` })
    .from(payments)
    .where(
      and(
        eq(payments.ownerId, ownerId),
        eq(payments.status, "active"),
        sql`${payments.paidOn} >= ${start} and ${payments.paidOn} <= ${end}`,
      ),
    );
  return roundMoney(r?.t ?? "0");
}

async function sumInvoiced(db: Db, ownerId: string, month: string) {
  const [r] = await db
    .select({ t: sql<string>`coalesce(sum(${invoices.total}), 0)` })
    .from(invoices)
    .where(
      and(eq(invoices.ownerId, ownerId), eq(invoices.status, "issued"), eq(invoices.periodStart, monthRange(month).start)),
    );
  return roundMoney(r?.t ?? "0");
}

export async function monthlyDeliveryTotals(db: Db, ownerId: string, month: string) {
  const { start, end } = monthRange(month);
  const rows = await db
    .select({
      milkType: deliveryItems.milkType,
      qty: sql<string>`coalesce(sum(${deliveryItems.quantity}), 0)`,
      amount: sql<string>`coalesce(sum(${deliveryItems.amount}), 0)`,
    })
    .from(deliveryItems)
    .innerJoin(deliveries, eq(deliveries.id, deliveryItems.deliveryId))
    .where(
      and(
        eq(deliveries.ownerId, ownerId),
        eq(deliveries.status, "delivered"),
        sql`${deliveries.deliveryDate} >= ${start} and ${deliveries.deliveryDate} <= ${end}`,
      ),
    )
    .groupBy(deliveryItems.milkType);
  const get = (m: "cow" | "buffalo") => {
    const r = rows.find((x) => x.milkType === m);
    return { qty: roundQty(r?.qty ?? "0"), amount: roundMoney(r?.amount ?? "0") };
  };
  return { cow: get("cow"), buffalo: get("buffalo") };
}

export async function getDashboard(db: Db, ownerId: string, today: string) {
  const month = today.slice(0, 7);
  const { start, end } = monthRange(month);
  const [activeRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(customers)
    .where(and(eq(customers.ownerId, ownerId), eq(customers.isActive, 1)));
  const todaySummary = await dailySummary(db, ownerId, today);
  const invoiced = await sumInvoiced(db, ownerId, month);
  const collected = await sumPayments(db, ownerId, start, end);
  const expenseSummary = await monthlyExpenseSummary(db, ownerId, start, end);
  const outstandingRows = await getOutstandingByCustomer(db, ownerId);
  const nameRows = await db.select({ id: customers.id, name: customers.name }).from(customers).where(eq(customers.ownerId, ownerId));
  const names = new Map(nameRows.map((n) => [n.id, n.name]));
  const outstanding = outstandingRows
    .map((o) => ({ ...o, name: names.get(o.customerId) ?? "" }))
    .sort((a, b) => dec(b.outstanding).comparedTo(dec(a.outstanding)));

  const recentPayments = await db
    .select({ id: payments.id, name: customers.name, amount: payments.amount, method: payments.method, paidOn: payments.paidOn })
    .from(payments)
    .innerJoin(customers, eq(customers.id, payments.customerId))
    .where(and(eq(payments.ownerId, ownerId), eq(payments.status, "active")))
    .orderBy(desc(payments.paidOn), desc(payments.createdAt))
    .limit(5);
  const recentExpenses = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.ownerId, ownerId), eq(expenses.status, "active")))
    .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt))
    .limit(5);

  // Six-month trends
  const trend: { month: string; cow: string; buffalo: string; collected: string; expenses: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = shiftMonth(month, -i);
    const r = monthRange(m);
    const d = await monthlyDeliveryTotals(db, ownerId, m);
    trend.push({
      month: m,
      cow: d.cow.qty,
      buffalo: d.buffalo.qty,
      collected: await sumPayments(db, ownerId, r.start, r.end),
      expenses: (await monthlyExpenseSummary(db, ownerId, r.start, r.end)).total,
    });
  }

  return {
    activeCustomers: activeRow?.n ?? 0,
    today: todaySummary,
    invoiced,
    collected,
    expenses: expenseSummary.total,
    surplus: subMoney(collected, expenseSummary.total),
    totalOutstanding: sumMoney(outstanding.map((o) => o.outstanding)),
    outstanding: outstanding.slice(0, 5),
    recentPayments: recentPayments.map((p) => ({ ...p, amount: roundMoney(p.amount) })),
    recentExpenses: recentExpenses.map((e) => ({ ...e, amount: roundMoney(e.amount) })),
    trend,
  };
}

export async function getMonthReport(db: Db, ownerId: string, month: string) {
  const { start, end } = monthRange(month);
  const totals = await monthlyDeliveryTotals(db, ownerId, month);

  // Daily delivery
  const daily = await db
    .select({
      date: deliveries.deliveryDate,
      milkType: deliveryItems.milkType,
      qty: sql<string>`sum(${deliveryItems.quantity})`,
    })
    .from(deliveryItems)
    .innerJoin(deliveries, eq(deliveries.id, deliveryItems.deliveryId))
    .where(
      and(
        eq(deliveries.ownerId, ownerId),
        eq(deliveries.status, "delivered"),
        sql`${deliveries.deliveryDate} >= ${start} and ${deliveries.deliveryDate} <= ${end}`,
      ),
    )
    .groupBy(deliveries.deliveryDate, deliveryItems.milkType);
  const dailyRows = daysInMonth(month).map((date) => {
    const cow = roundQty(daily.find((d) => d.date === date && d.milkType === "cow")?.qty ?? "0");
    const buffalo = roundQty(daily.find((d) => d.date === date && d.milkType === "buffalo")?.qty ?? "0");
    return { date, cow, buffalo, total: sumQty([cow, buffalo]) };
  });

  // Customer-wise delivery
  const perCustomer = await db
    .select({
      customerId: deliveries.customerId,
      name: customers.name,
      milkType: deliveryItems.milkType,
      qty: sql<string>`sum(${deliveryItems.quantity})`,
      amount: sql<string>`sum(${deliveryItems.amount})`,
    })
    .from(deliveryItems)
    .innerJoin(deliveries, eq(deliveries.id, deliveryItems.deliveryId))
    .innerJoin(customers, eq(customers.id, deliveries.customerId))
    .where(
      and(
        eq(deliveries.ownerId, ownerId),
        eq(deliveries.status, "delivered"),
        sql`${deliveries.deliveryDate} >= ${start} and ${deliveries.deliveryDate} <= ${end}`,
      ),
    )
    .groupBy(deliveries.customerId, customers.name, deliveryItems.milkType);
  const custMap = new Map<string, { name: string; cowQty: string; buffaloQty: string; amount: string }>();
  for (const r of perCustomer) {
    const c = custMap.get(r.customerId) ?? { name: r.name, cowQty: "0.000", buffaloQty: "0.000", amount: "0.00" };
    if (r.milkType === "cow") c.cowQty = roundQty(r.qty);
    else c.buffaloQty = roundQty(r.qty);
    c.amount = sumMoney([c.amount, r.amount]);
    custMap.set(r.customerId, c);
  }
  const customerWise = [...custMap.entries()]
    .map(([customerId, v]) => ({ customerId, ...v }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const invoicedRows = await db
    .select({
      id: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      customerName: customers.name,
      total: invoices.total,
    })
    .from(invoices)
    .innerJoin(customers, eq(customers.id, invoices.customerId))
    .where(and(eq(invoices.ownerId, ownerId), eq(invoices.status, "issued"), eq(invoices.periodStart, start)));
  const invoiced = sumMoney(invoicedRows.map((r) => r.total));

  const paymentRows = await db
    .select({
      method: payments.method,
      total: sql<string>`sum(${payments.amount})`,
      n: sql<number>`count(*)::int`,
    })
    .from(payments)
    .where(
      and(
        eq(payments.ownerId, ownerId),
        eq(payments.status, "active"),
        sql`${payments.paidOn} >= ${start} and ${payments.paidOn} <= ${end}`,
      ),
    )
    .groupBy(payments.method);
  const collectedByMethod = paymentRows.map((r) => ({ method: r.method, total: roundMoney(r.total), count: r.n }));
  const collected = sumMoney(collectedByMethod.map((r) => r.total));

  const expenseSummary = await monthlyExpenseSummary(db, ownerId, start, end);
  const outstandingRows = await getOutstandingByCustomer(db, ownerId);
  const nameRows = await db.select({ id: customers.id, name: customers.name }).from(customers).where(eq(customers.ownerId, ownerId));
  const names = new Map(nameRows.map((n) => [n.id, n.name]));
  const outstanding = outstandingRows
    .map((o) => ({ ...o, name: names.get(o.customerId) ?? "" }))
    .sort((a, b) => dec(b.outstanding).comparedTo(dec(a.outstanding)));

  return {
    totals,
    daily: dailyRows,
    customerWise,
    invoiced,
    invoicedRows: invoicedRows.map((r) => ({ ...r, total: roundMoney(r.total) })),
    collected,
    collectedByMethod,
    expenses: expenseSummary,
    outstanding,
    totalOutstanding: sumMoney(outstanding.map((o) => o.outstanding)),
    surplus: subMoney(collected, expenseSummary.total), // collected cash − recorded expenses
  };
}
