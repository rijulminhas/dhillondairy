import { dec } from "@/lib/calculations/money";

/** Display-only formatting of decimal strings (never used for calculation). */
export function formatINR(value: string | number, opts: { signed?: boolean } = {}): string {
  const d = dec(value);
  const abs = d.abs().toFixed(2);
  const [int, frac] = abs.split(".");
  // Indian digit grouping: 12,34,567
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}` : last3;
  const sign = d.isNegative() && !d.isZero() ? "-" : opts.signed && d.gt(0) ? "+" : "";
  return `${sign}₹${grouped}${frac === "00" ? "" : `.${frac}`}`;
}

export function formatQty(value: string | number): string {
  const s = dec(value).toFixed(3).replace(/\.?0+$/, "");
  return s === "" ? "0" : s;
}

export function formatLitres(value: string | number): string {
  return `${formatQty(value)} L`;
}

export function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatMonth(month: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}
