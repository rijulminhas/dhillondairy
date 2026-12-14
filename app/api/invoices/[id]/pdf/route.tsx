import { renderToBuffer } from "@react-pdf/renderer";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/db";
import { dairySettings } from "@/lib/db/schema";
import { requireOwnerId, UnauthorizedError } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { todayIST } from "@/lib/calculations/dates";
import { routing } from "@/lib/i18n/routing";
import { InvoiceDocument, type InvoicePdfData } from "@/lib/pdf/invoice-document";
import { getInvoiceDetail } from "@/services/billing.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Secure PDF download: session cookie required, invoice must belong to the authenticated owner. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const ownerId = await requireOwnerId();
    const { id } = await ctx.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

    const q = new URL(req.url).searchParams.get("locale");
    const locale = routing.locales.find((l) => l === q) ?? routing.defaultLocale;

    const db = getDb();
    const detail = await getInvoiceDetail(db, ownerId, id);
    const [settings] = await db.select().from(dairySettings).where(eq(dairySettings.ownerId, ownerId));
    const t = await getTranslations({ locale, namespace: "pdf" });
    const labelKeys = [
      "invoice", "billTo", "period", "invoiceDate", "invoiceNo", "description", "quantity", "rate", "amount",
      "subtotal", "adjustments", "total", "paid", "balance", "thanks", "cowMilk", "buffaloMilk", "phone",
      "draftWatermark", "voidWatermark",
    ] as const;
    const labels = Object.fromEntries(labelKeys.map((k) => [k, t(k)])) as InvoicePdfData["labels"];

    const { invoice, customer, items, paid, balance } = detail;
    const data: InvoicePdfData = {
      locale,
      dairy: {
        name: settings?.dairyName || "DhillonDairy",
        ownerName: settings?.ownerName ?? "",
        phone: settings?.phone ?? "",
        address: settings?.address ?? "",
      },
      customer: { name: customer.name, phone: customer.phone, address: customer.address },
      invoice: {
        number: invoice.invoiceNumber,
        status: invoice.status,
        periodStart: invoice.periodStart,
        periodEnd: invoice.periodEnd,
        date: todayIST(invoice.issuedAt ?? invoice.createdAt),
        subtotal: invoice.subtotal,
        adjustmentsTotal: invoice.adjustmentsTotal,
        total: invoice.total,
      },
      lines: items
        .filter((i) => i.kind === "milk" && i.milkType)
        .map((i) => ({ milkType: i.milkType!, quantity: i.quantity ?? "0", rate: i.rate ?? "0", amount: i.amount })),
      adjustments: items.filter((i) => i.kind === "adjustment").map((i) => ({ description: i.description, amount: i.amount })),
      paid,
      balance,
      labels,
    };

    const buffer = await renderToBuffer(<InvoiceDocument data={data} />);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof UnauthorizedError) return new Response("Unauthorized", { status: 401 });
    if (e instanceof AppError) return new Response("Not found", { status: 404 });
    return new Response("Failed to generate PDF", { status: 500 });
  }
}
