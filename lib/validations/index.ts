import { z } from "zod";
import { isIsoDate, isMonth } from "@/lib/calculations/dates";

/** Zod messages are translation keys (resolved on the client with t()). */
const req = "validation.required";

const decimal = (max = 1_000_000) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,3})?$/, "validation.invalidNumber")
    .refine((v) => Number(v) <= max, "validation.tooLarge");

const signedMoney = z
  .string()
  .trim()
  .regex(/^-?\d{1,9}(\.\d{1,2})?$/, "validation.invalidNumber");

export const moneyString = z
  .string()
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/, "validation.invalidNumber");

const dateStr = z.string().refine(isIsoDate, "validation.invalidDate");
const monthStr = z.string().refine(isMonth, "validation.invalidMonth");
const uuid = z.string().uuid();
const milkType = z.enum(["cow", "buffalo"]);
const session = z.enum(["morning", "evening"]);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("validation.email"),
  password: z.string().min(1, req).max(200),
});

export const customerSchema = z.object({
  name: z.string().trim().min(1, req).max(100, "validation.tooLong"),
  phone: z.string().trim().max(20, "validation.tooLong").regex(/^[0-9+\-\s]*$/, "validation.invalidPhone"),
  address: z.string().trim().max(300, "validation.tooLong"),
  notes: z.string().trim().max(500, "validation.tooLong"),
});

export const globalPricesSchema = z.object({
  cow: moneyString.refine((v) => Number(v) > 0, "validation.positive"),
  buffalo: moneyString.refine((v) => Number(v) > 0, "validation.positive"),
  effectiveFrom: dateStr,
});

export const customerRateSchema = z.object({
  customerId: uuid,
  milkType,
  price: moneyString.refine((v) => Number(v) > 0, "validation.positive").nullable(),
  effectiveFrom: dateStr,
});

export const scheduleSchema = z.object({
  customerId: uuid,
  session,
  cow: decimal(100),
  buffalo: decimal(100),
});

export const deliverySheetSchema = z.object({
  date: dateStr,
  session,
  entries: z
    .array(
      z.object({
        customerId: uuid,
        status: z.enum(["delivered", "skipped"]),
        cow: decimal(1000).or(z.literal("")),
        buffalo: decimal(1000).or(z.literal("")),
        notes: z.string().trim().max(500, "validation.tooLong"),
      }),
    )
    .min(1, "validation.nothingToSave")
    .max(500),
});

export const monthSchema = z.object({ month: monthStr });
export const customerMonthSchema = z.object({ customerId: uuid, month: monthStr });

export const adjustmentSchema = z.object({
  invoiceId: uuid,
  amount: signedMoney,
  reason: z.string().trim().min(1, req).max(200, "validation.tooLong"),
});

export const voidSchema = z.object({
  id: uuid,
  reason: z.string().trim().min(1, req).max(300, "validation.tooLong"),
});

export const paymentSchema = z.object({
  customerId: uuid,
  amount: moneyString.refine((v) => Number(v) > 0, "validation.positive"),
  method: z.enum(["cash", "upi", "bank"]),
  paidOn: dateStr,
  notes: z.string().trim().max(500, "validation.tooLong"),
  invoiceId: uuid.nullable().optional(),
});

export const expenseSchema = z.object({
  title: z.string().trim().min(1, req).max(150, "validation.tooLong"),
  amount: moneyString.refine((v) => Number(v) > 0, "validation.positive"),
  category: z.enum(["transportation", "animal_feed", "equipment", "maintenance", "electricity", "other"]),
  expenseDate: dateStr,
});

export const settingsSchema = z.object({
  dairyName: z.string().trim().min(1, req).max(100, "validation.tooLong"),
  ownerName: z.string().trim().max(100, "validation.tooLong"),
  phone: z.string().trim().max(20, "validation.tooLong").regex(/^[0-9+\-\s]*$/, "validation.invalidPhone"),
  address: z.string().trim().max(300, "validation.tooLong"),
});

export const passwordChangeSchema = z.object({
  current: z.string().min(1, req),
  next: z.string().min(10, "validation.passwordShort").max(200),
});
