import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { InvoiceDocument, type InvoicePdfData } from "@/lib/pdf/invoice-document";
import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

function data(locale: "en" | "hi"): InvoicePdfData {
  const labels = (locale === "en" ? en : hi).pdf as InvoicePdfData["labels"];
  return {
    locale,
    dairy: { name: locale === "hi" ? "ढिल्लों डेयरी" : "DhillonDairy", ownerName: locale === "hi" ? "रिजुल सिंह" : "Owner", phone: "9876543210", address: "Village Road, Punjab" },
    customer: { name: locale === "hi" ? "राहुल शर्मा" : "Rahul", phone: "9000000000", address: "Near Temple" },
    invoice: { number: "DD-00001", status: "issued", periodStart: "2026-12-01", periodEnd: "2026-12-31", date: "2026-12-31", subtotal: "2700.00", adjustmentsTotal: "-100.00", total: "2600.00" },
    lines: [
      { milkType: "cow", quantity: "30.000", rate: "55.00", amount: "1650.00" },
      { milkType: "buffalo", quantity: "15.000", rate: "70.00", amount: "1050.00" },
    ],
    adjustments: [{ description: locale === "hi" ? "छूट" : "Discount", amount: "-100.00" }],
    paid: "1000.00",
    balance: "1600.00",
    labels,
  };
}

describe("invoice PDF", () => {
  for (const locale of ["en", "hi"] as const) {
    it(`renders a valid PDF in ${locale}`, async () => {
      const buf = await renderToBuffer(<InvoiceDocument data={data(locale)} />);
      expect(buf.subarray(0, 4).toString()).toBe("%PDF");
      expect(buf.length).toBeGreaterThan(5000);
      const out = process.env.PDF_OUT_DIR;
      if (out) fs.writeFileSync(path.join(out, `invoice-${locale}.pdf`), buf);
    });
  }
});
