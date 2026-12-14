import { describe, expect, it } from "vitest";
import { lineAmount, sumMoney } from "@/lib/calculations/money";
import { resolvePrice, type CustomerRateRow, type GlobalPriceRow } from "@/lib/calculations/pricing";
import { buildInvoiceLines, computeInvoiceTotals, formatInvoiceNumber } from "@/lib/calculations/billing";
import { allocatePayment, validateAllocations } from "@/lib/calculations/allocation";
import { monthRange, shiftMonth, todayIST } from "@/lib/calculations/dates";

describe("money", () => {
  it("computes delivery amounts without floating point error", () => {
    expect(lineAmount("1.5", "55")).toBe("82.50");
    expect(lineAmount("1", "70")).toBe("70.00");
    expect(sumMoney([lineAmount("1.5", "55"), lineAmount("1", "70")])).toBe("152.50");
    expect(sumMoney(["0.1", "0.2"])).toBe("0.30");
  });
  it("rounds half up to paise", () => {
    expect(lineAmount("0.333", "55")).toBe("18.32"); // 18.315
    expect(lineAmount("0.25", "52.50")).toBe("13.13"); // 13.125
  });
});

const globals: GlobalPriceRow[] = [
  { milkType: "cow", price: "55.00", effectiveFrom: "2026-01-01" },
  { milkType: "buffalo", price: "70.00", effectiveFrom: "2026-01-01" },
  { milkType: "cow", price: "58.00", effectiveFrom: "2026-12-16" },
];

describe("pricing", () => {
  const rates: CustomerRateRow[] = [
    { customerId: "aman", milkType: "cow", price: "52.00", effectiveFrom: "2026-01-01" },
    { customerId: "raj", milkType: "buffalo", price: "68.00", effectiveFrom: "2026-01-01" },
  ];
  const r = (customerId: string, milkType: "cow" | "buffalo", date = "2026-12-10") =>
    resolvePrice({ date, milkType, customerId, globalPrices: globals, customerRates: rates });

  it("uses the global default when no override exists", () => {
    expect(r("rahul", "cow")).toEqual({ price: "55.00", source: "default" });
    expect(r("rahul", "buffalo")).toEqual({ price: "70.00", source: "default" });
  });
  it("prefers customer-specific price", () => {
    expect(r("aman", "cow")).toEqual({ price: "52.00", source: "custom" });
    expect(r("raj", "buffalo")).toEqual({ price: "68.00", source: "custom" });
    expect(r("aman", "buffalo")).toEqual({ price: "70.00", source: "default" });
  });
  it("global change does not overwrite a custom price", () => {
    expect(r("aman", "cow", "2026-12-20")).toEqual({ price: "52.00", source: "custom" });
    expect(r("rahul", "cow", "2026-12-20")).toEqual({ price: "58.00", source: "default" });
  });
  it("mid-month change keeps the historical rate for earlier dates", () => {
    expect(r("rahul", "cow", "2026-12-15")?.price).toBe("55.00");
    expect(r("rahul", "cow", "2026-12-16")?.price).toBe("58.00");
  });
  it("falls back to default after a custom override is removed", () => {
    const removed: CustomerRateRow[] = [
      ...rates,
      { customerId: "aman", milkType: "cow", price: null, effectiveFrom: "2026-12-12" },
    ];
    const at = (date: string) =>
      resolvePrice({ date, milkType: "cow", customerId: "aman", globalPrices: globals, customerRates: removed });
    expect(at("2026-12-11")).toEqual({ price: "52.00", source: "custom" });
    expect(at("2026-12-12")).toEqual({ price: "55.00", source: "default" });
  });
  it("returns null (never zero) when no price is configured", () => {
    expect(
      resolvePrice({ date: "2025-01-01", milkType: "cow", customerId: "x", globalPrices: globals, customerRates: [] }),
    ).toBeNull();
    expect(
      resolvePrice({ date: "2026-12-10", milkType: "cow", customerId: "x", globalPrices: [], customerRates: [] }),
    ).toBeNull();
  });
});

describe("billing", () => {
  it("builds the example invoice (Rahul ₹2,700)", () => {
    const items = [
      ...Array.from({ length: 30 }, () => ({ milkType: "cow" as const, quantity: "1.000", rate: "55.00" })),
      ...Array.from({ length: 15 }, () => ({ milkType: "buffalo" as const, quantity: "1.000", rate: "70.00" })),
    ];
    const lines = buildInvoiceLines(items);
    expect(lines).toEqual([
      { milkType: "cow", quantity: "30.000", rate: "55.00", amount: "1650.00" },
      { milkType: "buffalo", quantity: "15.000", rate: "70.00", amount: "1050.00" },
    ]);
    expect(computeInvoiceTotals(lines, []).total).toBe("2700.00");
  });
  it("splits lines by historical rate within one month", () => {
    const lines = buildInvoiceLines([
      { milkType: "cow", quantity: "10", rate: "55" },
      { milkType: "cow", quantity: "5", rate: "58" },
    ]);
    expect(lines.map((l) => [l.rate, l.quantity, l.amount])).toEqual([
      ["55.00", "10.000", "550.00"],
      ["58.00", "5.000", "290.00"],
    ]);
  });
  it("ignores zero quantities and applies signed adjustments", () => {
    const lines = buildInvoiceLines([
      { milkType: "cow", quantity: "0", rate: "55" },
      { milkType: "cow", quantity: "2", rate: "55" },
    ]);
    expect(lines).toHaveLength(1);
    expect(computeInvoiceTotals(lines, [{ amount: "-10.00" }, { amount: "5.50" }]).total).toBe("105.50");
  });
  it("rejects a negative invoice total", () => {
    expect(() => computeInvoiceTotals([{ amount: "10.00" }], [{ amount: "-20.00" }])).toThrow();
  });
  it("formats invoice numbers", () => {
    expect(formatInvoiceNumber(7)).toBe("DD-00007");
  });
});

describe("payment allocation", () => {
  const open = [
    { id: "b", sortKey: "2026-02", balance: "1000.00" },
    { id: "a", sortKey: "2026-01", balance: "2700.00" },
  ];
  it("partial payment", () => {
    const r = allocatePayment("1000", [{ id: "a", sortKey: "1", balance: "2700.00" }]);
    expect(r.allocations).toEqual([{ invoiceId: "a", amount: "1000.00" }]);
    expect(r.unallocated).toBe("0.00");
  });
  it("overpayment becomes advance credit", () => {
    const r = allocatePayment("3000", [{ id: "a", sortKey: "1", balance: "2700.00" }]);
    expect(r.allocations).toEqual([{ invoiceId: "a", amount: "2700.00" }]);
    expect(r.unallocated).toBe("300.00");
  });
  it("allocates oldest first across multiple invoices", () => {
    const r = allocatePayment("3000", open);
    expect(r.allocations).toEqual([
      { invoiceId: "a", amount: "2700.00" },
      { invoiceId: "b", amount: "300.00" },
    ]);
  });
  it("serves a preferred invoice first", () => {
    const r = allocatePayment("500", open, "b");
    expect(r.allocations).toEqual([{ invoiceId: "b", amount: "500.00" }]);
  });
  it("pure advance with no open invoices", () => {
    expect(allocatePayment("500", []).unallocated).toBe("500.00");
  });
  it("prevents over-allocation", () => {
    const bal = new Map([["a", "100.00"]]);
    expect(() => validateAllocations("500", [{ invoiceId: "a", amount: "150" }], bal)).toThrow("ALLOCATION_EXCEEDS_BALANCE");
    expect(() => validateAllocations("50", [{ invoiceId: "a", amount: "80" }], bal)).toThrow("ALLOCATION_EXCEEDS_PAYMENT");
    expect(() => validateAllocations("500", [{ invoiceId: "z", amount: "1" }], bal)).toThrow("ALLOCATION_INVOICE_NOT_OPEN");
  });
});

describe("dates", () => {
  it("computes calendar-month ranges", () => {
    expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(monthRange("2028-02").end).toBe("2028-02-29");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
  it("uses the Asia/Kolkata business date", () => {
    expect(todayIST(new Date("2026-12-13T19:00:00Z"))).toBe("2026-12-14");
  });
});

import { formatINR, formatQty } from "@/lib/format";
describe("formatting", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR("2700")).toBe("₹2,700");
    expect(formatINR("1234567.5")).toBe("₹12,34,567.50");
    expect(formatINR("82.5")).toBe("₹82.50");
    expect(formatINR("-50")).toBe("-₹50");
    expect(formatQty("1.500")).toBe("1.5");
    expect(formatQty("0.000")).toBe("0");
  });
});
