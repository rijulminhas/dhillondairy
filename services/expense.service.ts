import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import { expenses, type ExpenseCategory } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { dec, roundMoney, sumMoney } from "@/lib/calculations/money";

export interface ExpenseInput {
  title: string;
  amount: string;
  category: ExpenseCategory;
  expenseDate: string;
}

export async function listExpenses(
  db: Db,
  ownerId: string,
  f: { from?: string; to?: string; category?: ExpenseCategory; includeVoid?: boolean } = {},
) {
  const conds = [eq(expenses.ownerId, ownerId)];
  if (!f.includeVoid) conds.push(eq(expenses.status, "active"));
  if (f.from) conds.push(sql`${expenses.expenseDate} >= ${f.from}`);
  if (f.to) conds.push(sql`${expenses.expenseDate} <= ${f.to}`);
  if (f.category) conds.push(eq(expenses.category, f.category));
  const rows = await db
    .select()
    .from(expenses)
    .where(and(...conds))
    .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt))
    .limit(500);
  return rows.map((r) => ({ ...r, amount: roundMoney(r.amount) }));
}

export async function createExpense(db: Db, ownerId: string, input: ExpenseInput) {
  const amount = roundMoney(input.amount);
  if (!dec(amount).gt(0)) throw new AppError("amountPositive");
  const [row] = await db.insert(expenses).values({ ownerId, ...input, amount }).returning();
  return row;
}

export async function updateExpense(db: Db, ownerId: string, id: string, input: ExpenseInput) {
  const amount = roundMoney(input.amount);
  if (!dec(amount).gt(0)) throw new AppError("amountPositive");
  const [row] = await db
    .update(expenses)
    .set({ ...input, amount, updatedAt: new Date() })
    .where(and(eq(expenses.id, id), eq(expenses.ownerId, ownerId), eq(expenses.status, "active")))
    .returning();
  if (!row) throw new AppError("expenseNotFound");
  return row;
}

/** "Delete" = void with a reason; the row stays for history. */
export async function voidExpense(db: Db, ownerId: string, id: string, reason: string) {
  const [row] = await db
    .update(expenses)
    .set({ status: "void", voidReason: reason.trim(), updatedAt: new Date() })
    .where(and(eq(expenses.id, id), eq(expenses.ownerId, ownerId), eq(expenses.status, "active")))
    .returning();
  if (!row) throw new AppError("expenseNotFound");
}

export async function monthlyExpenseSummary(db: Db, ownerId: string, start: string, end: string) {
  const rows = await db
    .select({ category: expenses.category, total: sql<string>`coalesce(sum(${expenses.amount}), 0)` })
    .from(expenses)
    .where(
      and(
        eq(expenses.ownerId, ownerId),
        eq(expenses.status, "active"),
        sql`${expenses.expenseDate} >= ${start} and ${expenses.expenseDate} <= ${end}`,
      ),
    )
    .groupBy(expenses.category);
  const byCategory = rows.map((r) => ({ category: r.category, total: roundMoney(r.total) }));
  return { byCategory, total: sumMoney(byCategory.map((r) => r.total)) };
}
