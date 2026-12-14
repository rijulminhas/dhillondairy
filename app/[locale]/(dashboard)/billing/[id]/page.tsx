import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import { requirePageOwner } from "@/lib/auth/guard";
import { todayIST } from "@/lib/calculations/dates";
import { AppError } from "@/lib/errors";
import { formatDate, formatINR, formatMonth, formatQty } from "@/lib/format";
import { getInvoiceDetail } from "@/services/billing.service";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { InvoiceActions, RemoveAdjustmentButton } from "@/components/billing/invoice-actions";
import { Card, CardContent } from "@/components/ui/card";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let detail;
  try {
    detail = await getInvoiceDetail(db, ownerId, id);
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }
  const { invoice, customer, items, paid, balance } = detail;
  const lines = items.filter((i) => i.kind === "milk");
  const adjustments = items.filter((i) => i.kind === "adjustment");
  const statusLabel = invoice.status === "void" ? t("billing.voidStatus") : t(`billing.${invoice.status}`);

  return (
    <>
      <PageHeader
        title={`${t("billing.invoiceNumber")} ${invoice.invoiceNumber}`}
        description={formatMonth(invoice.periodStart.slice(0, 7), locale)}
        actions={<StatusBadge tone={invoice.status}>{statusLabel}</StatusBadge>}
      />
      <div className="mb-4">
        <InvoiceActions invoiceId={id} status={invoice.status} customerId={customer.id} month={invoice.periodStart.slice(0, 7)} locale={locale} />
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        {invoice.status === "draft" ? t("billing.draftNote") : invoice.status === "issued" ? t("billing.issuedNote") : invoice.voidReason}
      </p>

      <Card>
        <CardContent className="space-y-5">
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-muted-foreground">{t("billing.customer")}</p>
              <Link href={`/customers/${customer.id}`} className="font-medium hover:underline">{customer.name}</Link>
              <p className="text-muted-foreground">{customer.phone}</p>
            </div>
            <div>
              <p className="text-muted-foreground">{t("billing.period")}</p>
              <p className="font-medium">{formatDate(invoice.periodStart, locale)} – {formatDate(invoice.periodEnd, locale)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">{t("billing.invoiceDate")}</p>
              <p className="font-medium">{invoice.issuedAt ? formatDate(todayIST(invoice.issuedAt), locale) : "—"}</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border">
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 bg-muted px-3 py-2 text-xs font-medium text-muted-foreground">
              <span>{t("billing.description")}</span><span className="text-right">{t("common.quantity")}</span><span className="text-right">{t("common.rate")}</span><span className="text-right">{t("common.amount")}</span>
            </div>
            {lines.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">{t("billing.noBillable")}</p>}
            {lines.map((l) => (
              <div key={l.id} className="num grid grid-cols-[1fr_auto_auto_auto] gap-x-3 border-t px-3 py-2 text-sm">
                <span>{l.milkType === "cow" ? t("common.cowMilk") : t("common.buffaloMilk")}</span>
                <span className="text-right">{formatQty(l.quantity ?? 0)} L</span>
                <span className="text-right">{formatINR(l.rate ?? 0)}</span>
                <span className="text-right font-medium">{formatINR(l.amount)}</span>
              </div>
            ))}
            {adjustments.map((a) => (
              <div key={a.id} className="num flex items-center justify-between gap-3 border-t px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">{t("billing.adjustments")}: {a.description}</span>
                <span className="font-medium">{formatINR(a.amount, { signed: true })}</span>
                {invoice.status === "draft" && <RemoveAdjustmentButton invoiceId={id} itemId={a.id} />}
              </div>
            ))}
          </div>

          <dl className="num ml-auto max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">{t("billing.subtotal")}</dt><dd>{formatINR(invoice.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">{t("billing.adjustments")}</dt><dd>{formatINR(invoice.adjustmentsTotal, { signed: true })}</dd></div>
            <div className="flex justify-between border-t pt-1.5 text-base font-semibold"><dt>{t("billing.total")}</dt><dd>{formatINR(invoice.total)}</dd></div>
            {invoice.status === "issued" && (
              <>
                <div className="flex justify-between"><dt className="text-muted-foreground">{t("billing.paid")}</dt><dd className="text-success">{formatINR(paid)}</dd></div>
                <div className="flex justify-between font-semibold"><dt>{t("billing.balance")}</dt><dd className={Number(balance) > 0 ? "text-warning" : ""}>{formatINR(balance)}</dd></div>
              </>
            )}
          </dl>
        </CardContent>
      </Card>
    </>
  );
}
