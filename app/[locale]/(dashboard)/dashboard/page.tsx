import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { AlertTriangle, ReceiptText } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { requirePageOwner } from "@/lib/auth/guard";
import { milkPrices } from "@/lib/db/schema";
import { todayIST } from "@/lib/calculations/dates";
import { formatDate, formatINR, formatLitres, formatMonth } from "@/lib/format";
import { getDashboard } from "@/services/report.service";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { MilkTrendChart, RevenueExpenseChart } from "@/components/dashboard/dashboard-charts";

export default async function DashboardPage() {
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  const today = todayIST();
  const d = await getDashboard(db, ownerId, today);
  const priceRows = await db.select({ id: milkPrices.id }).from(milkPrices).where(eq(milkPrices.ownerId, ownerId)).limit(1);

  const trend = d.trend.map((p) => ({
    label: formatMonth(p.month, locale).split(" ")[0].slice(0, 3),
    cow: Number(p.cow),
    buffalo: Number(p.buffalo),
    collected: Number(p.collected),
    expenses: Number(p.expenses),
  }));

  const sessions = [
    { key: "morning", title: t("dashboard.morningDelivery"), s: d.today.morning },
    { key: "evening", title: t("dashboard.eveningDelivery"), s: d.today.evening },
  ] as const;

  return (
    <>
      <PageHeader
        title={t("dashboard.title")}
        description={formatDate(today, locale)}
        actions={
          <Link href="/deliveries" className={buttonVariants()}>
            {t("dashboard.recordDeliveries")}
          </Link>
        }
      />

      {priceRows.length === 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-warning/40 bg-[#fff8e1] p-4 text-sm">
          <AlertTriangle className="size-5 text-warning" />
          <span className="flex-1">{t("dashboard.setPrices")}</span>
          <Link href="/settings" className={buttonVariants({ variant: "outline", size: "sm" })}>
            {t("dashboard.goToSettings")}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("dashboard.activeCustomers")} value={d.activeCustomers} />
        <StatCard label={t("dashboard.todayCow")} value={formatLitres(d.today.totalCow)} />
        <StatCard label={t("dashboard.todayBuffalo")} value={formatLitres(d.today.totalBuffalo)} />
        <StatCard label={t("dashboard.todayTotal")} value={formatLitres(d.today.totalMilk)} />
        <StatCard label={t("dashboard.invoicedRevenue")} value={formatINR(d.invoiced)} hint={t("dashboard.invoicedHint")} />
        <StatCard label={t("dashboard.collected")} value={formatINR(d.collected)} hint={t("dashboard.collectedHint")} tone="success" />
        <StatCard label={t("dashboard.outstanding")} value={formatINR(d.totalOutstanding)} tone={Number(d.totalOutstanding) > 0 ? "warning" : "default"} />
        <StatCard label={t("dashboard.expenses")} value={formatINR(d.expenses)} hint={`${t("dashboard.surplus")}: ${formatINR(d.surplus)}`} />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {sessions.map(({ key, title, s }) => (
          <Card key={key}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">{t("common.cowMilk")}</p>
                  <p className="num text-lg font-semibold">{formatLitres(s.cow)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t("common.buffaloMilk")}</p>
                  <p className="num text-lg font-semibold">{formatLitres(s.buffalo)}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("dashboard.delivered")}: {s.delivered} · {t("dashboard.skipped")}: {s.skipped}
              </p>
              <Link href={`/deliveries?date=${today}&session=${key}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {t("dashboard.enterDelivery")}
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("dashboard.trends")}</CardTitle></CardHeader>
          <CardContent>
            <MilkTrendChart data={trend} cowLabel={t("common.cowMilk")} buffaloLabel={t("common.buffaloMilk")} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("dashboard.revenueExpense")}</CardTitle></CardHeader>
          <CardContent>
            <RevenueExpenseChart data={trend} collectedLabel={t("dashboard.collected")} expensesLabel={t("dashboard.expenses")} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>{t("dashboard.outstandingCustomers")}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.outstanding.length === 0 && <p className="text-sm text-muted-foreground">{t("dashboard.noOutstanding")}</p>}
            {d.outstanding.map((o) => (
              <Link key={o.customerId} href={`/customers/${o.customerId}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted">
                <span className="truncate">{o.name}</span>
                <span className="num font-medium text-warning">{formatINR(o.outstanding)}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("dashboard.recentPayments")}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.recentPayments.length === 0 && <p className="text-sm text-muted-foreground">{t("dashboard.noPayments")}</p>}
            {d.recentPayments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(p.paidOn, locale)} · {t(`payments.${p.method}`)}</span>
                </span>
                <span className="num font-medium text-success">{formatINR(p.amount)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("dashboard.recentExpenses")}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.recentExpenses.length === 0 && <p className="text-sm text-muted-foreground">{t("dashboard.noExpenses")}</p>}
            {d.recentExpenses.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{e.title}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(e.expenseDate, locale)} · {t(`expenses.categories.${e.category}`)}</span>
                </span>
                <span className="num font-medium">{formatINR(e.amount)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
        <ReceiptText className="size-3.5" /> {t("reports.invoicedNote")}
      </p>
    </>
  );
}
