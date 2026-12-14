import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/types";
import { createTestDb, seedOwner } from "./helpers/testdb";
import { createCustomer, setSchedule, getSchedules, getCustomer } from "@/services/customer.service";
import { setCustomerRate, setGlobalPrice, resolvePricesForDate } from "@/services/pricing.service";
import { getDeliverySheet, saveDeliverySheet, getCustomerDeliveries } from "@/services/delivery.service";
import {
  addAdjustment, generateAllInvoices, generateInvoice, getInvoiceDetail, issueInvoice, listInvoices, previewMonth, voidInvoice,
} from "@/services/billing.service";
import { recordPayment, voidPayment } from "@/services/payment.service";
import { getCustomerBalance } from "@/services/ledger.service";
import { createExpense, monthlyExpenseSummary, voidExpense } from "@/services/expense.service";
import { getMonthReport } from "@/services/report.service";
import { AppError } from "@/lib/errors";

let db: Db;
let owner: string;
let other: string;

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toMatchObject({ code });
  await p.catch((e) => expect(e).toBeInstanceOf(AppError));
}

const cust = (name: string) => createCustomer(db, owner, { name, phone: "99", address: "", notes: "" });
const deliver = (customerId: string, date: string, session: "morning" | "evening", cow: string, buffalo = "0") =>
  saveDeliverySheet(db, owner, date, session, [{ customerId, status: "delivered", cow, buffalo, notes: "" }]);

beforeEach(async () => {
  db = await createTestDb();
  owner = await seedOwner(db);
  other = await seedOwner(db, "other@test.local");
  await setGlobalPrice(db, owner, "cow", "55", "2026-01-01");
  await setGlobalPrice(db, owner, "buffalo", "70", "2026-01-01");
});

describe("deliveries", () => {
  it("blocks saving when no price is configured (never assumes zero)", async () => {
    const o2 = await seedOwner(db, "p@test.local");
    const c = await createCustomer(db, o2, { name: "X", phone: "", address: "", notes: "" });
    await expectCode(
      saveDeliverySheet(db, o2, "2026-12-01", "morning", [{ customerId: c.id, status: "delivered", cow: "1", buffalo: "0", notes: "" }]),
      "priceMissing",
    );
  });

  it("records morning and evening deliveries with snapshotted rates and amounts", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "1.5", "1");
    await deliver(c.id, "2026-12-01", "evening", "0.5");
    const h = await getCustomerDeliveries(db, owner, c.id, "2026-12");
    expect(h).toHaveLength(2);
    expect(h[0]).toMatchObject({ session: "morning", cowQty: "1.500", cowRate: "55.00", buffaloQty: "1.000", buffaloRate: "70.00", amount: "152.50" });
    expect(h[1].amount).toBe("27.50");
  });

  it("is idempotent: retrying the same save never duplicates records", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "1");
    await deliver(c.id, "2026-12-01", "morning", "1");
    await deliver(c.id, "2026-12-01", "morning", "2"); // correction
    const h = await getCustomerDeliveries(db, owner, c.id, "2026-12");
    expect(h).toHaveLength(1);
    expect(h[0].cowQty).toBe("2.000");
  });

  it("skipped deliveries carry no items and no charge", async () => {
    const c = await cust("Rahul");
    await saveDeliverySheet(db, owner, "2026-12-02", "morning", [{ customerId: c.id, status: "skipped", cow: "1", buffalo: "0", notes: "away" }]);
    const h = await getCustomerDeliveries(db, owner, c.id, "2026-12");
    expect(h[0]).toMatchObject({ status: "skipped", amount: "0.00", cowQty: "0.000" });
  });

  it("loads schedule quantities as defaults without changing the schedule", async () => {
    const c = await cust("Aman");
    await setSchedule(db, owner, c.id, "morning", "1", "0");
    await setSchedule(db, owner, c.id, "evening", "0.5", "0.5");
    const sheet = await getDeliverySheet(db, owner, "2026-12-03", "evening");
    expect(sheet[0]).toMatchObject({ status: "pending", cow: "0.500", buffalo: "0.500" });
    await deliver(c.id, "2026-12-03", "evening", "2"); // extra milk
    expect((await getSchedules(db, owner, c.id)).evening.cow).toBe("0.500");
  });

  it("rejects delivered rows with no quantity", async () => {
    const c = await cust("Rahul");
    await expectCode(deliver(c.id, "2026-12-01", "morning", "0", "0"), "quantityRequired");
  });
});

describe("pricing", () => {
  it("applies custom override, then falls back after removal, preserving history", async () => {
    const c = await cust("Aman");
    await setCustomerRate(db, owner, c.id, "cow", "52", "2026-01-01");
    await deliver(c.id, "2026-12-01", "morning", "1");
    await setCustomerRate(db, owner, c.id, "cow", null, "2026-12-10");
    await deliver(c.id, "2026-12-11", "morning", "1");
    const h = await getCustomerDeliveries(db, owner, c.id, "2026-12");
    expect(h.map((d) => d.cowRate)).toEqual(["52.00", "55.00"]);
    const p = await resolvePricesForDate(db, owner, [c.id], "2026-12-11");
    expect(p.get(`${c.id}|cow`)).toEqual({ price: "55.00", source: "default" });
  });

  it("a global price change never rewrites past deliveries or issued invoices", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "10");
    const inv = await generateInvoice(db, owner, c.id, "2026-12");
    await issueInvoice(db, owner, inv);
    await setGlobalPrice(db, owner, "cow", "60", "2026-12-05");
    await deliver(c.id, "2026-12-06", "morning", "1").catch((e) => expect(e.code).toBe("deliveryLocked"));
    const d = await getInvoiceDetail(db, owner, inv);
    expect(d.invoice.total).toBe("550.00");
  });
});

describe("billing", () => {
  it("bills the full calendar month, groups by rate, excludes skipped, includes extra", async () => {
    const c = await cust("Rahul");
    for (let day = 1; day <= 10; day++) await deliver(c.id, `2026-12-${String(day).padStart(2, "0")}`, "morning", "1", "0.5");
    await setGlobalPrice(db, owner, "cow", "58", "2026-12-11");
    for (let day = 11; day <= 15; day++) await deliver(c.id, `2026-12-${day}`, "morning", "1");
    await saveDeliverySheet(db, owner, "2026-12-16", "morning", [{ customerId: c.id, status: "skipped", cow: "1", buffalo: "0", notes: "" }]);
    await deliver(c.id, "2026-12-17", "evening", "2.5"); // extra
    await deliver(c.id, "2026-11-30", "morning", "9"); // other month — excluded
    await deliver(c.id, "2027-01-01", "morning", "9"); // other month — excluded

    const id = await generateInvoice(db, owner, c.id, "2026-12");
    const d = await getInvoiceDetail(db, owner, id);
    const lines = d.items.filter((i) => i.kind === "milk").map((i) => [i.milkType, i.quantity, i.rate, i.amount]);
    expect(lines).toEqual([
      ["cow", "10.000", "55.00", "550.00"],
      ["cow", "7.500", "58.00", "435.00"],
      ["buffalo", "5.000", "70.00", "350.00"],
    ]);
    expect(d.invoice.total).toBe("1335.00");
    expect(d.invoice.periodStart).toBe("2026-12-01");
    expect(d.invoice.periodEnd).toBe("2026-12-31");
  });

  it("prevents duplicate invoices; draft is refreshed instead", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "1");
    const a = await generateInvoice(db, owner, c.id, "2026-12");
    await deliver(c.id, "2026-12-02", "morning", "1");
    const b = await generateInvoice(db, owner, c.id, "2026-12");
    expect(b).toBe(a);
    expect((await getInvoiceDetail(db, owner, a)).invoice.total).toBe("110.00");
    await issueInvoice(db, owner, a);
    await expectCode(generateInvoice(db, owner, c.id, "2026-12"), "invoiceExists");
    expect(await listInvoices(db, owner, { month: "2026-12" })).toHaveLength(1);
  });

  it("refuses an invoice with no deliveries", async () => {
    const c = await cust("Rahul");
    await expectCode(generateInvoice(db, owner, c.id, "2026-12"), "noDeliveries");
  });

  it("supports adjustments with reason on drafts, and issued invoices are immutable", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "10");
    const id = await generateInvoice(db, owner, c.id, "2026-12");
    await expectCode(addAdjustment(db, owner, id, "-50", " "), "reasonRequired");
    await addAdjustment(db, owner, id, "-50", "Discount");
    expect((await getInvoiceDetail(db, owner, id)).invoice.total).toBe("500.00");
    await issueInvoice(db, owner, id);
    await expectCode(addAdjustment(db, owner, id, "10", "late"), "invoiceImmutable");
    await expectCode(issueInvoice(db, owner, id), "invoiceNotDraft");
    // Later deliveries in that month are locked and cannot change the issued invoice
    await expectCode(deliver(c.id, "2026-12-05", "morning", "1"), "deliveryLocked");
    expect((await getInvoiceDetail(db, owner, id)).invoice.total).toBe("500.00");
  });

  it("voiding an invoice allows regeneration with a new number", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "1");
    const id = await generateInvoice(db, owner, c.id, "2026-12");
    await issueInvoice(db, owner, id);
    await voidInvoice(db, owner, id, "mistake");
    const id2 = await generateInvoice(db, owner, c.id, "2026-12");
    expect(id2).not.toBe(id);
    const nums = (await listInvoices(db, owner)).map((i) => i.invoiceNumber).sort();
    expect(nums).toEqual(["DD-00001", "DD-00002"]);
  });

  it("generates for all customers and handles partial-month customers", async () => {
    const a = await cust("A");
    const b = await cust("B");
    await cust("C-no-deliveries");
    await deliver(a.id, "2026-12-01", "morning", "1");
    await deliver(b.id, "2026-12-20", "morning", "1"); // joined late
    const preview = await previewMonth(db, owner, "2026-12");
    expect(preview.map((p) => p.name)).toEqual(["A", "B"]);
    expect(await generateAllInvoices(db, owner, "2026-12")).toEqual({ created: 2, skipped: 0 });
    expect(await generateAllInvoices(db, owner, "2026-12")).toEqual({ created: 2, skipped: 0 }); // idempotent refresh
    expect(await listInvoices(db, owner, { month: "2026-12" })).toHaveLength(2);
  });
});

describe("payments", () => {
  async function issued(name: string, month: string, liters: string) {
    const c = await cust(name);
    await deliver(c.id, `${month}-01`, "morning", liters);
    const id = await generateInvoice(db, owner, c.id, month);
    await issueInvoice(db, owner, id);
    return { c, id };
  }

  it("handles partial then full payment and outstanding balance", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "30", "15"); // 30×55 + 15×70 = 2700
    await issueInvoice(db, owner, await generateInvoice(db, owner, c.id, "2026-12"));
    const bal0 = await getCustomerBalance(db, owner, c.id);
    expect(bal0.outstanding).toBe("2700.00");
    await recordPayment(db, owner, { customerId: c.id, amount: "1000", method: "cash", paidOn: "2026-12-20", notes: "" });
    expect((await getCustomerBalance(db, owner, c.id)).outstanding).toBe("1700.00");
    await recordPayment(db, owner, { customerId: c.id, amount: "1700", method: "upi", paidOn: "2026-12-21", notes: "" });
    const bal = await getCustomerBalance(db, owner, c.id);
    expect(bal.outstanding).toBe("0.00");
    expect(bal.advanceCredit).toBe("0.00");
  });

  it("overpayment is kept as advance credit, separate from the invoice payment", async () => {
    const { c, id } = await issued("Rahul", "2026-12", "10"); // 550
    const r = await recordPayment(db, owner, { customerId: c.id, amount: "850", method: "bank", paidOn: "2026-12-20", notes: "" });
    expect(r.advanceKept).toBe("300.00");
    const bal = await getCustomerBalance(db, owner, c.id);
    expect(bal).toMatchObject({ outstanding: "0.00", advanceCredit: "300.00", paidAgainstInvoices: "550.00" });
    expect((await getInvoiceDetail(db, owner, id)).paid).toBe("550.00");
  });

  it("advance payment before an invoice is applied automatically when the invoice is issued", async () => {
    const c = await cust("Aman");
    await recordPayment(db, owner, { customerId: c.id, amount: "200", method: "cash", paidOn: "2026-12-01", notes: "advance" });
    expect((await getCustomerBalance(db, owner, c.id)).advanceCredit).toBe("200.00");
    await deliver(c.id, "2026-12-02", "morning", "10"); // 550
    const id = await generateInvoice(db, owner, c.id, "2026-12");
    await issueInvoice(db, owner, id);
    expect(await getCustomerBalance(db, owner, c.id)).toMatchObject({ outstanding: "350.00", advanceCredit: "0.00" });
  });

  it("allocates one payment across multiple invoices oldest-first and never over-allocates", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-11-01", "morning", "10"); // 550
    await deliver(c.id, "2026-12-01", "morning", "10"); // 550
    for (const m of ["2026-11", "2026-12"]) await issueInvoice(db, owner, await generateInvoice(db, owner, c.id, m));
    await recordPayment(db, owner, { customerId: c.id, amount: "700", method: "cash", paidOn: "2026-12-10", notes: "" });
    const inv = await listInvoices(db, owner, { customerId: c.id });
    const byMonth = Object.fromEntries(inv.map((i) => [i.periodStart, i.balance]));
    expect(byMonth["2026-11-01"]).toBe("0.00");
    expect(byMonth["2026-12-01"]).toBe("400.00");
  });

  it("payment can target a specific invoice first", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-11-01", "morning", "10");
    await deliver(c.id, "2026-12-01", "morning", "10");
    const ids: string[] = [];
    for (const m of ["2026-11", "2026-12"]) {
      const id = await generateInvoice(db, owner, c.id, m);
      await issueInvoice(db, owner, id);
      ids.push(id);
    }
    await recordPayment(db, owner, { customerId: c.id, amount: "100", method: "cash", paidOn: "2026-12-10", notes: "", invoiceId: ids[1] });
    expect((await getInvoiceDetail(db, owner, ids[1])).balance).toBe("450.00");
    expect((await getInvoiceDetail(db, owner, ids[0])).balance).toBe("550.00");
  });

  it("voiding a payment re-opens invoices; voiding an invoice returns money to advance credit", async () => {
    const { c, id } = await issued("Rahul", "2026-12", "10");
    const { payment } = await recordPayment(db, owner, { customerId: c.id, amount: "550", method: "cash", paidOn: "2026-12-10", notes: "" });
    await voidInvoice(db, owner, id, "wrong");
    expect(await getCustomerBalance(db, owner, c.id)).toMatchObject({ outstanding: "0.00", advanceCredit: "550.00" });
    await voidPayment(db, owner, payment.id, "bounced");
    expect(await getCustomerBalance(db, owner, c.id)).toMatchObject({ advanceCredit: "0.00" });
  });

  it("rejects non-positive payments", async () => {
    const c = await cust("Rahul");
    await expectCode(recordPayment(db, owner, { customerId: c.id, amount: "0", method: "cash", paidOn: "2026-12-01", notes: "" }), "amountPositive");
  });
});

describe("expenses and reports", () => {
  it("summarises expenses, ignores voided ones, and separates collected from invoiced", async () => {
    const c = await cust("Rahul");
    await deliver(c.id, "2026-12-01", "morning", "10");
    await issueInvoice(db, owner, await generateInvoice(db, owner, c.id, "2026-12"));
    await recordPayment(db, owner, { customerId: c.id, amount: "300", method: "cash", paidOn: "2026-12-05", notes: "" });
    await createExpense(db, owner, { title: "Feed", amount: "100.50", category: "animal_feed", expenseDate: "2026-12-02" });
    const e = await createExpense(db, owner, { title: "Oops", amount: "999", category: "other", expenseDate: "2026-12-03" });
    await voidExpense(db, owner, e.id, "duplicate");
    expect((await monthlyExpenseSummary(db, owner, "2026-12-01", "2026-12-31")).total).toBe("100.50");
    const r = await getMonthReport(db, owner, "2026-12");
    expect(r).toMatchObject({ invoiced: "550.00", collected: "300.00", surplus: "199.50", totalOutstanding: "250.00" });
    expect(r.totals.cow.qty).toBe("10.000");
  });
});

describe("data ownership", () => {
  it("never exposes or mutates another owner's records", async () => {
    const c = await cust("Mine");
    await deliver(c.id, "2026-12-01", "morning", "1");
    expect(await getCustomer(db, other, c.id)).toBeNull();
    await expectCode(
      saveDeliverySheet(db, other, "2026-12-01", "morning", [{ customerId: c.id, status: "delivered", cow: "1", buffalo: "0", notes: "" }]),
      "customerNotFound",
    );
    await expectCode(generateInvoice(db, other, c.id, "2026-12"), "customerNotFound");
    await expectCode(recordPayment(db, other, { customerId: c.id, amount: "10", method: "cash", paidOn: "2026-12-01", notes: "" }), "customerNotFound");
    await expectCode(setCustomerRate(db, other, c.id, "cow", "1", "2026-12-01"), "customerNotFound");
    expect(await getCustomerDeliveries(db, owner, c.id, "2026-12")).toHaveLength(1);
  });
});

import { currentGlobalPrices } from "@/services/pricing.service";
describe("global price settings", () => {
  it("reports the default price in force and keeps history on change", async () => {
    expect(await currentGlobalPrices(db, owner, "2026-06-01")).toEqual({ cow: "55.00", buffalo: "70.00" });
    await setGlobalPrice(db, owner, "cow", "60", "2026-12-20");
    expect((await currentGlobalPrices(db, owner, "2026-12-19")).cow).toBe("55.00");
    expect((await currentGlobalPrices(db, owner, "2026-12-20")).cow).toBe("60.00");
    expect((await currentGlobalPrices(db, owner, "2025-01-01")).cow).toBeNull(); // before any configured price
  });
});
