import Decimal from "decimal.js";

/**
 * Financial arithmetic. Amounts are carried as decimal strings (matching the
 * PostgreSQL NUMERIC columns) and computed with decimal.js — never with JS
 * floating point. Rounding strategy: ROUND_HALF_UP to 2 decimal places (paise)
 * applied once per delivery line (quantity × rate).
 */
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export type DecimalLike = string | number | Decimal;

export function dec(value: DecimalLike): Decimal {
  return new Decimal(value);
}

export function roundMoney(value: DecimalLike): string {
  return dec(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function roundQty(value: DecimalLike): string {
  return dec(value).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toFixed(3);
}

/** Amount = quantity × rate, rounded to paise. */
export function lineAmount(quantity: DecimalLike, rate: DecimalLike): string {
  return roundMoney(dec(quantity).mul(dec(rate)));
}

export function sumMoney(values: DecimalLike[]): string {
  return roundMoney(values.reduce<Decimal>((acc, v) => acc.plus(dec(v)), dec(0)));
}

export function sumQty(values: DecimalLike[]): string {
  return roundQty(values.reduce<Decimal>((acc, v) => acc.plus(dec(v)), dec(0)));
}

export function addMoney(a: DecimalLike, b: DecimalLike): string {
  return roundMoney(dec(a).plus(dec(b)));
}

export function subMoney(a: DecimalLike, b: DecimalLike): string {
  return roundMoney(dec(a).minus(dec(b)));
}

export function cmpMoney(a: DecimalLike, b: DecimalLike): -1 | 0 | 1 {
  return dec(a).comparedTo(dec(b)) as -1 | 0 | 1;
}

export function minMoney(a: DecimalLike, b: DecimalLike): string {
  return roundMoney(Decimal.min(dec(a), dec(b)));
}

export function isPositive(value: DecimalLike): boolean {
  return dec(value).gt(0);
}

export function isValidDecimal(value: unknown): boolean {
  if (typeof value !== "string" && typeof value !== "number") return false;
  try {
    return dec(value).isFinite();
  } catch {
    return false;
  }
}
