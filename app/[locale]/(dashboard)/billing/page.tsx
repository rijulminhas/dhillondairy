import { getTranslations } from "next-intl/server";
import { ReceiptText } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { requirePageOwner } from "@/lib/auth/guard";
import { currentMonthIST, isMonth, monthRange } from "@/lib/calculations/dates";
import { formatDate, formatINR, formatMonth, formatQty } from "@/lib/format";
import { listInvoices, previewMonth } from "@/services/billing.service";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { GenerateAllButton, GenerateOneButton } from "@/components/billing/billing-actions";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  const sp = await searchParams;
  const month = sp.month && isMonth(sp.month) ? sp.month : currentMonthIST();
  const { start, end } = monthRange(month);
  const [preview, invoices] = await Promise.all([previewMonth(db, ownerId, month), listInvoices(db, ownerId, { month })]);
  const draftable = preview.filter((p) => p.existingStatus !== "issued" && p.lines.length > 0);

  return (
    <>
      <PageHeader
        title={t("billing.title")}
        description={`${formatDate(start, locale)} – ${formatDate(end, locale)}`}
        actions={<><MonthPicker month={month} /><GenerateAllButton month={month} disabled={draftable.length === 0} /></>}
      />

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>{t("billing.preview")} — {formatMonth(month, locale)}</CardTitle>
          <p className="text-sm text-muted-foreground">{t("billing.previewHint")}</p>
        </CardHeader>
        <CardContent className="divide-y p-0">
          {preview.length === 0 && <div className="p-4"><p className="text-sm text-muted-foreground">{t("billing.noBillable")}</p></div>}
          {preview.map((p) => (
            <div key={p.customerId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link href={`/customers/${p.customerId}`} className="font-medium hover:underline">{p.name}</Link>
                <p className="num text-sm text-muted-foreground">
                  {p.lines.map((l) => `${l.milkType === "cow" ? t("common.cow") : t("common.buffalo")} ${formatQty(l.quantity)} L × ${formatINR(l.rate)}`).join(" · ")}
                </p>
              </div>
              <span className="num font-semibold">{formatINR(p.subtotal)}</span>
              {p.existingInvoiceId ? (
                <Link href={`/billing/${p.existingInvoiceId}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                  {p.existingStatus === "issued" ? t("billing.alreadyIssued") : t("billing.existingDraft")}
                </Link>
              ) : (
                <GenerateOneButton month={month} customerId={p.customerId} />
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <h2 className="mb-2 text-lg font-semibold">{t("billing.monthInvoices")}</h2>
      {invoices.length === 0 ? (
        <EmptyState icon={ReceiptText} title={t("billing.noInvoices")} />
      ) : (
        <Card className="divide-y p-0">
          {invoices.map((i) => (
            <Link key={i.id} href={`/billing/${i.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
              <span className="min-w-0">
                <span className="block font-medium">{i.customerName}</span>
                <span className="text-sm text-muted-foreground">{i.invoiceNumber}</span>
              </span>
              <span className="flex items-center gap-3">
                <StatusBadge tone={i.status}>{t(i.status === "void" ? "billing.voidStatus" : `billing.${i.status}`)}</StatusBadge>
                <span className="text-right">
                  <span className="num block font-semibold">{formatINR(i.total)}</span>
                  {i.status === "issued" && <span className={`num text-xs ${Number(i.balance) > 0 ? "text-warning" : "text-success"}`}>{t("billing.balance")}: {formatINR(i.balance)}</span>}
                </span>
              </span>
            </Link>
          ))}
        </Card>
      )}
    </>
  );
}
