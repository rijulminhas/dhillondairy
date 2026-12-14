import fs from "node:fs";
import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import { formatDate, formatINR, formatQty } from "@/lib/format";

/**
 * Invoice layout. Hindi support: the Noto Sans Devanagari family ships as separate Latin and
 * Devanagari font files, so each string is split into script runs rendered with the matching font.
 */
const fontDir = path.join(process.cwd(), "public", "fonts");
let registered = false;
function registerFonts() {
  if (registered) return;
  registered = true;
  Font.register({
    family: "DDLatin",
    fonts: [
      { src: path.join(fontDir, "NotoSans-Latin-Regular.woff"), fontWeight: 400 },
      { src: path.join(fontDir, "NotoSans-Latin-Bold.woff"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "DDDeva",
    fonts: [
      { src: path.join(fontDir, "NotoSans-Devanagari-Regular.woff"), fontWeight: 400 },
      { src: path.join(fontDir, "NotoSans-Devanagari-Bold.woff"), fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((word) => [word]);
}

const GREEN = "#0f4c45";
const CREAM = "#faf8f1";
const MUTED = "#5f6e69";
const LINE = "#e4dfcf";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: "#14201d", fontFamily: "DDLatin" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, maxWidth: "60%" },
  logo: { width: 44, height: 44 },
  dairyName: { fontSize: 16, fontWeight: 700, color: GREEN },
  muted: { color: MUTED },
  invTitle: { fontSize: 20, fontWeight: 700, color: GREEN, textAlign: "right" },
  right: { alignItems: "flex-end", gap: 2 },
  metaRow: { flexDirection: "row", gap: 24, marginBottom: 20, padding: 12, backgroundColor: CREAM, borderRadius: 6 },
  metaCol: { flex: 1, gap: 2 },
  label: { fontSize: 8, color: MUTED, textTransform: "uppercase", marginBottom: 2 },
  thead: { flexDirection: "row", backgroundColor: GREEN, color: "#fbf6e6", paddingVertical: 6, paddingHorizontal: 8, fontWeight: 700 },
  tr: { flexDirection: "row", paddingVertical: 7, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: LINE },
  cDesc: { flex: 3 },
  cQty: { flex: 1.3, textAlign: "right" },
  cRate: { flex: 1.2, textAlign: "right" },
  cAmt: { flex: 1.5, textAlign: "right" },
  totals: { marginTop: 14, alignSelf: "flex-end", width: 230, gap: 4 },
  totalRow: { flexDirection: "row", justifyContent: "space-between" },
  grand: { borderTopWidth: 1, borderTopColor: GREEN, paddingTop: 5, marginTop: 2, fontSize: 12, fontWeight: 700 },
  balance: { backgroundColor: GREEN, color: "#fbf6e6", padding: 7, borderRadius: 4, fontWeight: 700, fontSize: 12 },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, textAlign: "center", color: MUTED, fontSize: 9 },
  watermark: { position: "absolute", top: 330, left: 120, fontSize: 90, color: "#c8c2ae", opacity: 0.35, transform: "rotate(-30deg)", fontWeight: 700 },
});

const DEVA = /([\u0900-\u097F\u200C\u200D\u20B9]+)/;
const isDeva = (p: string) => /[\u0900-\u097F\u20B9]/.test(p);

function T({ children, style }: { children: string | number; style?: Style | Style[] }) {
  const parts = String(children).split(DEVA).filter(Boolean);
  return (
    <Text style={style}>
      {parts.map((p, i) => (
        <Text key={i} style={{ fontFamily: isDeva(p) ? "DDDeva" : "DDLatin" }}>{p}</Text>
      ))}
    </Text>
  );
}

export interface InvoicePdfData {
  locale: string;
  dairy: { name: string; ownerName: string; phone: string; address: string };
  customer: { name: string; phone: string; address: string };
  invoice: {
    number: string;
    status: "draft" | "issued" | "void";
    periodStart: string;
    periodEnd: string;
    date: string; // YYYY-MM-DD
    subtotal: string;
    adjustmentsTotal: string;
    total: string;
  };
  lines: { milkType: "cow" | "buffalo"; quantity: string; rate: string; amount: string }[];
  adjustments: { description: string; amount: string }[];
  paid: string;
  balance: string;
  labels: Record<
    | "invoice" | "billTo" | "period" | "invoiceDate" | "invoiceNo" | "description" | "quantity" | "rate" | "amount"
    | "subtotal" | "adjustments" | "total" | "paid" | "balance" | "thanks" | "cowMilk" | "buffaloMilk" | "phone"
    | "draftWatermark" | "voidWatermark",
    string
  >;
}

export function InvoiceDocument({ data }: { data: InvoicePdfData }) {
  registerFonts();
  const { dairy, customer, invoice, labels: L, locale } = data;
  const logo = { data: fs.readFileSync(path.join(process.cwd(), "public", "logo", "logo-512.png")), format: "png" as const };
  const issued = invoice.status === "issued";

  return (
    <Document title={`${L.invoice} ${invoice.number}`} author={dairy.name}>
      <Page size="A4" style={s.page}>
        {invoice.status !== "issued" && (
          <T style={s.watermark}>{invoice.status === "draft" ? L.draftWatermark : L.voidWatermark}</T>
        )}
        <View style={s.header}>
          <View style={s.brand}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={logo} style={s.logo} />
            <View>
              <T style={s.dairyName}>{dairy.name}</T>
              {dairy.ownerName ? <T style={s.muted}>{dairy.ownerName}</T> : null}
              {dairy.phone ? <T style={s.muted}>{`${L.phone}: ${dairy.phone}`}</T> : null}
              {dairy.address ? <T style={s.muted}>{dairy.address}</T> : null}
            </View>
          </View>
          <View style={s.right}>
            <T style={s.invTitle}>{L.invoice}</T>
            <T>{`${L.invoiceNo} ${invoice.number}`}</T>
            <T style={s.muted}>{`${L.invoiceDate}: ${formatDate(invoice.date, locale)}`}</T>
          </View>
        </View>

        <View style={s.metaRow}>
          <View style={s.metaCol}>
            <T style={s.label}>{L.billTo}</T>
            <T style={{ fontWeight: 700 }}>{customer.name}</T>
            {customer.phone ? <T style={s.muted}>{customer.phone}</T> : null}
            {customer.address ? <T style={s.muted}>{customer.address}</T> : null}
          </View>
          <View style={s.metaCol}>
            <T style={s.label}>{L.period}</T>
            <T>{`${formatDate(invoice.periodStart, locale)} – ${formatDate(invoice.periodEnd, locale)}`}</T>
          </View>
        </View>

        <View style={s.thead}>
          <T style={s.cDesc}>{L.description}</T>
          <T style={s.cQty}>{L.quantity}</T>
          <T style={s.cRate}>{L.rate}</T>
          <T style={s.cAmt}>{L.amount}</T>
        </View>
        {data.lines.map((l, i) => (
          <View key={i} style={s.tr} wrap={false}>
            <T style={s.cDesc}>{l.milkType === "cow" ? L.cowMilk : L.buffaloMilk}</T>
            <T style={s.cQty}>{`${formatQty(l.quantity)} L`}</T>
            <T style={s.cRate}>{formatINR(l.rate)}</T>
            <T style={s.cAmt}>{formatINR(l.amount)}</T>
          </View>
        ))}
        {data.adjustments.map((a, i) => (
          <View key={`a${i}`} style={s.tr} wrap={false}>
            <T style={s.cDesc}>{`${L.adjustments}: ${a.description}`}</T>
            <T style={s.cQty}>{""}</T>
            <T style={s.cRate}>{""}</T>
            <T style={s.cAmt}>{formatINR(a.amount, { signed: true })}</T>
          </View>
        ))}

        <View style={s.totals} wrap={false}>
          <View style={s.totalRow}><T style={s.muted}>{L.subtotal}</T><T>{formatINR(invoice.subtotal)}</T></View>
          <View style={s.totalRow}><T style={s.muted}>{L.adjustments}</T><T>{formatINR(invoice.adjustmentsTotal, { signed: true })}</T></View>
          <View style={[s.totalRow, s.grand]}><T>{L.total}</T><T>{formatINR(invoice.total)}</T></View>
          {issued && (
            <>
              <View style={s.totalRow}><T style={s.muted}>{L.paid}</T><T>{formatINR(data.paid)}</T></View>
              <View style={[s.totalRow, s.balance]}><T>{L.balance}</T><T>{formatINR(data.balance)}</T></View>
            </>
          )}
        </View>

        <T style={s.footer}>{L.thanks}</T>
      </Page>
    </Document>
  );
}
