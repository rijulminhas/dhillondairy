import { getTranslations } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import { requirePageOwner } from "@/lib/auth/guard";
import { currentMonthIST, isMonth } from "@/lib/calculations/dates";
import { formatDate, formatINR, formatLitres, formatMonth } from "@/lib/format";
import { sumQty } from "@/lib/calculations/money";
import { getMonthReport } from "@/services/report.service";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { StatCard } from "@/components/shared/stat-card";
import { DailyMilkChart } from "@/components/dashboard/dashboard-charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TABS = ["daily", "customerWise", "sales", "invoiced", "collection", "outstanding", "expenses", "surplus"] as const;
type Tab = (typeof TABS)[number];

function Row({ cells, head }: { cells: React.ReactNode[]; head?: boolean }) {
  return (
    <div className={cn("num grid items-center gap-x-3 px-3 py-2 text-sm", head ? "bg-muted text-xs font-medium text-muted-foreground" : "border-t")} style={{ gridTemplateColumns: `minmax(0,1.6fr) repeat(${cells.length - 1}, minmax(0,1fr))` }}>
      {cells.map((c, i) => <span key={i} className={i === 0 ? "" : "text-right"}>{c}</span>)}
    </div>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string; tab?: string }> }) {
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  const sp = await searchParams;
  const month = sp.month && isMonth(sp.month) ? sp.month : currentMonthIST();
  const tab: Tab = TABS.find((x) => x === sp.tab) ?? "daily";
  const r = await getMonthReport(db, ownerId, month);

  const cowSales = r.totals.cow.amount;
  const buffaloSales = r.totals.buffalo.amount;

  return (
    <>
      <PageHeader title={t("reports.title")} description={formatMonth(month, locale)} actions={<MonthPicker month={month} />} />
      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label={t("reports.title")}>
        {TABS.map((x) => (
          <Link
            key={x}
            href={`/reports?month=${month}&tab=${x}`}
            aria-current={tab === x ? "page" : undefined}
            className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium", tab === x ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}
          >
            {t(`reports.${x}`)}
          </Link>
        ))}
      </nav>

      {tab === "daily" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <StatCard label={t("common.cowMilk")} value={formatLitres(r.totals.cow.qty)} />
            <StatCard label={t("common.buffaloMilk")} value={formatLitres(r.totals.buffalo.qty)} />
            <StatCard label={t("reports.totalMilk")} value={formatLitres(sumQty([r.totals.cow.qty, r.totals.buffalo.qty]))} />
          </div>
          <Card>
            <CardHeader><CardTitle>{t("reports.dailyChart")}</CardTitle></CardHeader>
            <CardContent>
              <DailyMilkChart
                data={r.daily.map((d) => ({ label: d.date.slice(8), cow: Number(d.cow), buffalo: Number(d.buffalo) }))}
                cowLabel={t("common.cowMilk")}
                buffaloLabel={t("common.buffaloMilk")}
              />
            </CardContent>
          </Card>
          <Card className="overflow-hidden p-0">
            <Row head cells={[t("common.date"), t("common.cow"), t("common.buffalo"), t("common.total")]} />
            {r.daily.filter((d) => Number(d.total) > 0).map((d) => (
              <Row key={d.date} cells={[formatDate(d.date, locale), formatLitres(d.cow), formatLitres(d.buffalo), formatLitres(d.total)]} />
            ))}
            {r.daily.every((d) => Number(d.total) === 0) && <p className="px-3 py-4 text-sm text-muted-foreground">{t("reports.empty")}</p>}
          </Card>
        </div>
      )}

      {tab === "customerWise" && (
        <Card className="overflow-hidden p-0">
          <Row head cells={[t("common.customer"), t("common.cow"), t("common.buffalo"), t("common.amount")]} />
          {r.customerWise.map((c) => (
            <Row key={c.customerId} cells={[<Link key="l" href={`/customers/${c.customerId}`} className="hover:underline">{c.name}</Link>, formatLitres(c.cowQty), formatLitres(c.buffaloQty), formatINR(c.amount)]} />
          ))}
          {r.customerWise.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">{t("reports.empty")}</p>}
        </Card>
      )}

      {tab === "sales" && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label={t("reports.cowSales")} value={formatINR(cowSales)} hint={`${formatLitres(r.totals.cow.qty)}`} />
            <StatCard label={t("reports.buffaloSales")} value={formatINR(buffaloSales)} hint={`${formatLitres(r.totals.buffalo.qty)}`} />
            <StatCard label={t("reports.salesTotal")} value={formatINR(Number(cowSales) + Number(buffaloSales))} hint={t("reports.value")} />
          </div>
        </div>
      )}

      {tab === "invoiced" && (
        <div className="space-y-3">
          <StatCard label={t("reports.invoiced")} value={formatINR(r.invoiced)} hint={t("reports.invoicedNote")} />
          <Card className="overflow-hidden p-0">
            <Row head cells={[t("common.customer"), t("reports.invoice"), t("common.amount")]} />
            {r.invoicedRows.map((i) => <Row key={i.id} cells={[i.customerName, <Link key="l" href={`/billing/${i.id}`} className="hover:underline">{i.invoiceNumber}</Link>, formatINR(i.total)]} />)}
            {r.invoicedRows.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">{t("reports.empty")}</p>}
          </Card>
        </div>
      )}

      {tab === "collection" && (
        <div className="space-y-3">
          <StatCard label={t("reports.collected")} value={formatINR(r.collected)} hint={t("reports.collectedNote")} tone="success" />
          <Card className="overflow-hidden p-0">
            <Row head cells={[t("common.method"), t("reports.count"), t("common.amount")]} />
            {r.collectedByMethod.map((m) => <Row key={m.method} cells={[t(`payments.${m.method}`), m.count, formatINR(m.total)]} />)}
            {r.collectedByMethod.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">{t("reports.empty")}</p>}
          </Card>
        </div>
      )}

      {tab === "outstanding" && (
        <div className="space-y-3">
          <StatCard label={t("reports.totalOutstanding")} value={formatINR(r.totalOutstanding)} tone={Number(r.totalOutstanding) > 0 ? "warning" : "default"} />
          <Card className="overflow-hidden p-0">
            <Row head cells={[t("common.customer"), t("common.balance")]} />
            {r.outstanding.map((o) => <Row key={o.customerId} cells={[<Link key="l" href={`/customers/${o.customerId}`} className="hover:underline">{o.name}</Link>, formatINR(o.outstanding)]} />)}
            {r.outstanding.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">{t("dashboard.noOutstanding")}</p>}
          </Card>
        </div>
      )}

      {tab === "expenses" && (
        <div className="space-y-3">
          <StatCard label={t("reports.totalExpenses")} value={formatINR(r.expenses.total)} />
          <Card className="overflow-hidden p-0">
            <Row head cells={[t("expenses.category"), t("common.amount")]} />
            {r.expenses.byCategory.map((c) => <Row key={c.category} cells={[t(`expenses.categories.${c.category}`), formatINR(c.total)]} />)}
            {r.expenses.byCategory.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">{t("reports.empty")}</p>}
          </Card>
        </div>
      )}

      {tab === "surplus" && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label={t("reports.invoiced")} value={formatINR(r.invoiced)} hint={t("reports.invoicedNote")} />
            <StatCard label={t("reports.collected")} value={formatINR(r.collected)} hint={t("reports.collectedNote")} tone="success" />
            <StatCard label={t("reports.totalExpenses")} value={formatINR(r.expenses.total)} />
          </div>
          <Card>
            <CardContent className="space-y-1">
              <p className="text-sm text-muted-foreground">{t("reports.surplusFormula")}</p>
              <p className={cn("num text-3xl font-semibold", Number(r.surplus) < 0 ? "text-destructive" : "text-success")}>{formatINR(r.surplus)}</p>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
