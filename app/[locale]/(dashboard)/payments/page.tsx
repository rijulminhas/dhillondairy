import { getTranslations } from "next-intl/server";
import { Wallet } from "lucide-react";
import { requirePageOwner } from "@/lib/auth/guard";
import { currentMonthIST, isMonth, todayIST } from "@/lib/calculations/dates";
import { formatDate, formatINR, formatMonth } from "@/lib/format";
import { listCustomers } from "@/services/customer.service";
import { getInvoiceBalances, getPaymentUnallocated, getOutstandingByCustomer } from "@/services/ledger.service";
import { listPayments } from "@/services/payment.service";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { PaymentForm } from "@/components/payments/payment-form";
import { VoidPaymentButton } from "@/components/payments/void-payment-button";
import { Card } from "@/components/ui/card";
import { sumMoney } from "@/lib/calculations/money";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ month?: string; customer?: string }> }) {
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  const sp = await searchParams;
  const month = sp.month && isMonth(sp.month) ? sp.month : currentMonthIST();

  const [customers, open, outstanding, credits, payments] = await Promise.all([
    listCustomers(db, ownerId, { status: "all" }),
    getInvoiceBalances(db, ownerId, { onlyOpen: true }),
    getOutstandingByCustomer(db, ownerId),
    getPaymentUnallocated(db, ownerId, { onlyOpen: true }),
    listPayments(db, ownerId, { month }),
  ]);
  const owed = new Map(outstanding.map((o) => [o.customerId, o.outstanding]));
  const advance = new Map<string, string[]>();
  for (const c of credits) advance.set(c.customerId, [...(advance.get(c.customerId) ?? []), c.unallocated]);

  const options = customers
    .filter((c) => c.isActive === 1 || owed.has(c.id))
    .map((c) => ({ id: c.id, name: c.name, outstanding: owed.get(c.id) ?? "0.00", advance: sumMoney(advance.get(c.id) ?? []) }));
  const openInvoices = open.map((i) => ({
    id: i.id,
    customerId: i.customerId,
    label: `${i.invoiceNumber} · ${formatMonth(i.periodStart.slice(0, 7), locale)}`,
    balance: i.balance,
  }));
  const defaultCustomerId = options.some((o) => o.id === sp.customer) ? sp.customer : undefined;
  const monthTotal = sumMoney(payments.filter((p) => p.status === "active").map((p) => p.amount));

  return (
    <>
      <PageHeader title={t("payments.title")} />
      <PaymentForm customers={options} openInvoices={openInvoices} today={todayIST()} defaultCustomerId={defaultCustomerId} />

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t("payments.history")} <span className="num text-sm font-normal text-muted-foreground">· {formatINR(monthTotal)}</span></h2>
        <MonthPicker month={month} />
      </div>
      {payments.length === 0 ? (
        <EmptyState icon={Wallet} title={t("payments.empty")} />
      ) : (
        <Card className="divide-y p-0">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.customerName}</p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(p.paidOn, locale)} · {t(`payments.${p.method}`)}
                  {p.notes && ` · ${p.notes}`}
                </p>
                {p.status === "active" && Number(p.unallocated) > 0 && (
                  <p className="num text-xs text-success">{t("payments.unallocated")}: {formatINR(p.unallocated)}</p>
                )}
                {p.status === "void" && <StatusBadge tone="void">{t("common.voided")}</StatusBadge>}
              </div>
              <span className={`num font-semibold ${p.status === "void" ? "text-muted-foreground line-through" : ""}`}>{formatINR(p.amount)}</span>
              {p.status === "active" && <VoidPaymentButton id={p.id} />}
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
