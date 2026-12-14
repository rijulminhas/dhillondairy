import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Wallet } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { requirePageOwner } from "@/lib/auth/guard";
import { currentMonthIST, isMonth, todayIST } from "@/lib/calculations/dates";
import { formatDate, formatINR, formatMonth, formatQty } from "@/lib/format";
import { getCustomer, getSchedules } from "@/services/customer.service";
import { currentPricesForCustomer } from "@/services/pricing.service";
import { getCustomerDeliveries } from "@/services/delivery.service";
import { getCustomerBalance } from "@/services/ledger.service";
import { listInvoices } from "@/services/billing.service";
import { listPayments } from "@/services/payment.service";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { MonthPicker } from "@/components/shared/month-picker";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { CustomerActiveToggle } from "@/components/customers/customer-active-toggle";
import { CustomerPrices } from "@/components/customers/customer-prices";
import { ScheduleEditor } from "@/components/customers/schedule-editor";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function CustomerProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const customer = await getCustomer(db, ownerId, id);
  if (!customer) notFound();

  const month = sp.month && isMonth(sp.month) ? sp.month : currentMonthIST();
  const today = todayIST();
  const [prices, schedule, deliveries, balance, invoices, payments] = await Promise.all([
    currentPricesForCustomer(db, ownerId, id, today),
    getSchedules(db, ownerId, id),
    getCustomerDeliveries(db, ownerId, id, month),
    getCustomerBalance(db, ownerId, id),
    listInvoices(db, ownerId, { customerId: id }),
    listPayments(db, ownerId, { customerId: id, month }),
  ]);

  const view = (p: typeof prices.cow) => ({ price: p?.price ?? null, source: p?.source ?? null });

  return (
    <>
      <PageHeader
        title={customer.name}
        description={[customer.phone, customer.address].filter(Boolean).join(" · ")}
        actions={
          <>
            <StatusBadge tone={customer.isActive ? "active" : "inactive"}>
              {customer.isActive ? t("customers.statusActive") : t("customers.statusInactive")}
            </StatusBadge>
            <CustomerFormDialog customer={{ id, name: customer.name, phone: customer.phone, address: customer.address, notes: customer.notes }} />
            <CustomerActiveToggle id={id} isActive={customer.isActive === 1} />
            <Link href={`/payments?customer=${id}`} className={buttonVariants()}>
              <Wallet /> {t("customers.recordPayment")}
            </Link>
          </>
        }
      />
      {customer.notes && <p className="mb-4 rounded-lg bg-secondary px-3 py-2 text-sm">{customer.notes}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("customers.outstanding")} value={formatINR(balance.outstanding)} tone={Number(balance.outstanding) > 0 ? "warning" : "default"} />
        <StatCard label={t("customers.advanceCredit")} value={formatINR(balance.advanceCredit)} tone={Number(balance.advanceCredit) > 0 ? "success" : "default"} />
        <StatCard label={t("customers.invoiced")} value={formatINR(balance.invoiced)} />
        <StatCard label={t("customers.paid")} value={formatINR(balance.paidAgainstInvoices)} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("customers.prices")}</CardTitle></CardHeader>
          <CardContent>
            <CustomerPrices customerId={id} today={today} prices={{ cow: view(prices.cow), buffalo: view(prices.buffalo) }} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("customers.schedule")}</CardTitle></CardHeader>
          <CardContent><ScheduleEditor customerId={id} schedule={schedule} /></CardContent>
        </Card>
      </div>

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{formatMonth(month, locale)}</h2>
        <MonthPicker month={month} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("customers.deliveryHistory")}</CardTitle></CardHeader>
          <CardContent className="divide-y">
            {deliveries.length === 0 && <p className="text-sm text-muted-foreground">{t("customers.noDeliveries")}</p>}
            {deliveries.map((d) => (
              <div key={d.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {formatDate(d.date, locale)} · {t(`common.${d.session}`)}
                  </p>
                  {d.status === "skipped" ? (
                    <p className="text-muted-foreground">{t("customers.skippedLabel")}</p>
                  ) : (
                    <p className="num text-muted-foreground">
                      {Number(d.cowQty) > 0 && `${t("common.cow")} ${formatQty(d.cowQty)} L × ${formatINR(d.cowRate ?? 0)}`}
                      {Number(d.cowQty) > 0 && Number(d.buffaloQty) > 0 && " · "}
                      {Number(d.buffaloQty) > 0 && `${t("common.buffalo")} ${formatQty(d.buffaloQty)} L × ${formatINR(d.buffaloRate ?? 0)}`}
                    </p>
                  )}
                  {d.notes && <p className="text-xs italic text-muted-foreground">{d.notes}</p>}
                </div>
                <span className="num font-medium">{formatINR(d.amount)}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>{t("customers.invoices")}</CardTitle></CardHeader>
            <CardContent className="divide-y">
              {invoices.length === 0 && <p className="text-sm text-muted-foreground">{t("customers.noInvoices")}</p>}
              {invoices.map((i) => (
                <Link key={i.id} href={`/billing/${i.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-muted/50">
                  <span className="min-w-0">
                    <span className="block font-medium">{i.invoiceNumber} · {formatMonth(i.periodStart.slice(0, 7), locale)}</span>
                    <StatusBadge tone={i.status}>{t(i.status === "void" ? "billing.voidStatus" : `billing.${i.status}`)}</StatusBadge>
                  </span>
                  <span className="text-right">
                    <span className="num block font-medium">{formatINR(i.total)}</span>
                    {i.status === "issued" && Number(i.balance) > 0 && <span className="num text-xs text-warning">{formatINR(i.balance)}</span>}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t("customers.payments")}</CardTitle></CardHeader>
            <CardContent className="divide-y">
              {payments.length === 0 && <p className="text-sm text-muted-foreground">{t("customers.noPayments")}</p>}
              {payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    {formatDate(p.paidOn, locale)} · {t(`payments.${p.method}`)}
                    {p.status === "void" && <span className="ml-2"><StatusBadge tone="void">{t("common.voided")}</StatusBadge></span>}
                  </span>
                  <span className={`num font-medium ${p.status === "void" ? "text-muted-foreground line-through" : ""}`}>{formatINR(p.amount)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
