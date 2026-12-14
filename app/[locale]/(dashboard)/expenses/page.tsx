import { getTranslations } from "next-intl/server";
import { Receipt } from "lucide-react";
import { requirePageOwner } from "@/lib/auth/guard";
import { currentMonthIST, isIsoDate, isMonth, monthRange, todayIST } from "@/lib/calculations/dates";
import { sumMoney } from "@/lib/calculations/money";
import { formatDate, formatINR, formatMonth } from "@/lib/format";
import { listExpenses, monthlyExpenseSummary } from "@/services/expense.service";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { MonthPicker } from "@/components/shared/month-picker";
import { selectClass } from "@/components/shared/form-field";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { ExpenseDialog } from "@/components/expenses/expense-dialog";
import { VoidExpenseButton } from "@/components/expenses/void-expense-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; category?: string; from?: string; to?: string }>;
}) {
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  const sp = await searchParams;
  const month = sp.month && isMonth(sp.month) ? sp.month : currentMonthIST();
  const range = monthRange(month);
  // Explicit date filters override the month selection.
  const from = sp.from && isIsoDate(sp.from) ? sp.from : range.start;
  const to = sp.to && isIsoDate(sp.to) ? sp.to : range.end;
  const category = EXPENSE_CATEGORIES.find((c) => c === sp.category);

  const [rows, summary] = await Promise.all([
    listExpenses(db, ownerId, { from, to, category }),
    monthlyExpenseSummary(db, ownerId, range.start, range.end),
  ]);
  const filteredTotal = sumMoney(rows.map((r) => r.amount));
  const today = todayIST();

  return (
    <>
      <PageHeader title={t("expenses.title")} actions={<><MonthPicker month={month} /><ExpenseDialog today={today} /></>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>{t("expenses.monthlySummary")} — {formatMonth(month, locale)}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {summary.byCategory.length === 0 && <p className="text-muted-foreground">{t("expenses.empty")}</p>}
            {summary.byCategory.map((c) => (
              <div key={c.category} className="flex justify-between"><span>{t(`expenses.categories.${c.category}`)}</span><span className="num font-medium">{formatINR(c.total)}</span></div>
            ))}
            <div className="flex justify-between border-t pt-2 font-semibold"><span>{t("expenses.total")}</span><span className="num">{formatINR(summary.total)}</span></div>
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-2">
          <form method="get" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="month" value={month} />
            <label className="text-xs text-muted-foreground">{t("common.from")}<Input type="date" name="from" defaultValue={from} className="w-auto" /></label>
            <label className="text-xs text-muted-foreground">{t("common.to")}<Input type="date" name="to" defaultValue={to} className="w-auto" /></label>
            <label className="text-xs text-muted-foreground">{t("expenses.filterCategory")}
              <select name="category" defaultValue={category ?? ""} className={`${selectClass} w-auto`}>
                <option value="">{t("expenses.allCategories")}</option>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`expenses.categories.${c}`)}</option>)}
              </select>
            </label>
            <Button type="submit" variant="outline">{t("common.apply")}</Button>
          </form>

          {rows.length === 0 ? (
            <EmptyState icon={Receipt} title={t("expenses.empty")} />
          ) : (
            <Card className="divide-y p-0">
              {rows.map((e) => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{e.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(e.expenseDate, locale)} · {t(`expenses.categories.${e.category}`)} · {t("expenses.addedOn")} {formatDate(todayIST(e.createdAt), locale)}
                    </p>
                  </div>
                  <span className="num font-semibold">{formatINR(e.amount)}</span>
                  <ExpenseDialog today={today} expense={{ id: e.id, title: e.title, amount: e.amount, category: e.category, expenseDate: e.expenseDate }} />
                  <VoidExpenseButton id={e.id} />
                </div>
              ))}
              <div className="flex justify-between px-4 py-3 text-sm font-semibold"><span>{t("common.total")}</span><span className="num">{formatINR(filteredTotal)}</span></div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
