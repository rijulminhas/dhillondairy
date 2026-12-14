import { relations, sql } from "drizzle-orm";
import {
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Ownership strategy: `users` is the dairy owner. Every business table carries
 * `owner_id` and every query is scoped by it, so adding more dairy owners later
 * requires no redesign.
 */

export const milkTypeEnum = pgEnum("milk_type", ["cow", "buffalo"]);
export const sessionEnum = pgEnum("delivery_session", ["morning", "evening"]);
export const deliveryStatusEnum = pgEnum("delivery_status", ["delivered", "skipped"]);
export const invoiceStatusEnum = pgEnum("invoice_status", ["draft", "issued", "void"]);
export const invoiceItemKindEnum = pgEnum("invoice_item_kind", ["milk", "adjustment"]);
export const paymentMethodEnum = pgEnum("payment_method", ["cash", "upi", "bank"]);
export const recordStatusEnum = pgEnum("record_status", ["active", "void"]);
export const expenseCategoryEnum = pgEnum("expense_category", [
  "transportation",
  "animal_feed",
  "equipment",
  "maintenance",
  "electricity",
  "other",
]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

export const authAttempts = pgTable("auth_attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
});

export const dairySettings = pgTable("dairy_settings", {
  id: id(),
  ownerId: uuid("owner_id").notNull().unique().references(() => users.id),
  dairyName: text("dairy_name").notNull().default("DhillonDairy"),
  ownerName: text("owner_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  language: text("language").notNull().default("en"),
  nextInvoiceNumber: integer("next_invoice_number").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const customers = pgTable(
  "customers",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    address: text("address").notNull().default(""),
    notes: text("notes").notNull().default(""),
    isActive: integer("is_active").notNull().default(1), // 1 = active, 0 = deactivated (never deleted)
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("customers_owner_idx").on(t.ownerId, t.isActive)],
);

/** Global default prices. Append-only; the row with the latest effective_from <= date applies. */
export const milkPrices = pgTable(
  "milk_prices",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    milkType: milkTypeEnum("milk_type").notNull(),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("milk_prices_unique").on(t.ownerId, t.milkType, t.effectiveFrom),
  ],
);

/** Customer overrides. price NULL = override removed (back to global default) from effective_from. */
export const customerRates = pgTable(
  "customer_rates",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    milkType: milkTypeEnum("milk_type").notNull(),
    price: numeric("price", { precision: 10, scale: 2 }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("customer_rates_unique").on(t.customerId, t.milkType, t.effectiveFrom),
    index("customer_rates_owner_idx").on(t.ownerId),
  ],
);

export const customerSchedules = pgTable(
  "customer_schedules",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    session: sessionEnum("session").notNull(),
    cowQty: numeric("cow_qty", { precision: 10, scale: 3 }).notNull().default("0"),
    buffaloQty: numeric("buffalo_qty", { precision: 10, scale: 3 }).notNull().default("0"),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("customer_schedules_unique").on(t.customerId, t.session)],
);

export const deliveries = pgTable(
  "deliveries",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    deliveryDate: date("delivery_date", { mode: "string" }).notNull(),
    session: sessionEnum("session").notNull(),
    status: deliveryStatusEnum("status").notNull(),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Idempotency: one delivery record per customer/date/session, so retries never duplicate.
    uniqueIndex("deliveries_unique").on(t.customerId, t.deliveryDate, t.session),
    index("deliveries_owner_date_idx").on(t.ownerId, t.deliveryDate),
  ],
);

/** Snapshot of milk type, quantity, applied rate and amount at delivery time. */
export const deliveryItems = pgTable(
  "delivery_items",
  {
    id: id(),
    deliveryId: uuid("delivery_id").notNull().references(() => deliveries.id, { onDelete: "cascade" }),
    milkType: milkTypeEnum("milk_type").notNull(),
    quantity: numeric("quantity", { precision: 10, scale: 3 }).notNull(),
    rate: numeric("rate", { precision: 10, scale: 2 }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  },
  (t) => [uniqueIndex("delivery_items_unique").on(t.deliveryId, t.milkType)],
);

export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    invoiceNumber: text("invoice_number").notNull(),
    periodStart: date("period_start", { mode: "string" }).notNull(),
    periodEnd: date("period_end", { mode: "string" }).notNull(),
    status: invoiceStatusEnum("status").notNull().default("draft"),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0"),
    adjustmentsTotal: numeric("adjustments_total", { precision: 12, scale: 2 }).notNull().default("0"),
    total: numeric("total", { precision: 12, scale: 2 }).notNull().default("0"),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidReason: text("void_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("invoices_number_unique").on(t.ownerId, t.invoiceNumber),
    // Duplicate prevention: one live (non-void) invoice per customer per calendar month.
    uniqueIndex("invoices_period_unique")
      .on(t.ownerId, t.customerId, t.periodStart)
      .where(sql`${t.status} <> 'void'`),
    index("invoices_owner_period_idx").on(t.ownerId, t.periodStart),
  ],
);

export const invoiceItems = pgTable(
  "invoice_items",
  {
    id: id(),
    invoiceId: uuid("invoice_id").notNull().references(() => invoices.id),
    kind: invoiceItemKindEnum("kind").notNull(),
    description: text("description").notNull(),
    milkType: milkTypeEnum("milk_type"),
    quantity: numeric("quantity", { precision: 10, scale: 3 }),
    rate: numeric("rate", { precision: 10, scale: 2 }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(), // signed for adjustments
    createdAt: createdAt(),
  },
  (t) => [index("invoice_items_invoice_idx").on(t.invoiceId)],
);

export const payments = pgTable(
  "payments",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    method: paymentMethodEnum("method").notNull(),
    paidOn: date("paid_on", { mode: "string" }).notNull(),
    notes: text("notes").notNull().default(""),
    status: recordStatusEnum("status").notNull().default("active"),
    voidReason: text("void_reason"),
    createdAt: createdAt(),
  },
  (t) => [index("payments_owner_customer_idx").on(t.ownerId, t.customerId, t.paidOn)],
);

export const paymentAllocations = pgTable(
  "payment_allocations",
  {
    id: id(),
    paymentId: uuid("payment_id").notNull().references(() => payments.id),
    invoiceId: uuid("invoice_id").notNull().references(() => invoices.id),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("payment_allocations_payment_idx").on(t.paymentId),
    index("payment_allocations_invoice_idx").on(t.invoiceId),
  ],
);

export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    title: text("title").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    category: expenseCategoryEnum("category").notNull(),
    expenseDate: date("expense_date", { mode: "string" }).notNull(),
    status: recordStatusEnum("status").notNull().default("active"),
    voidReason: text("void_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("expenses_owner_date_idx").on(t.ownerId, t.expenseDate)],
);

export const customersRelations = relations(customers, ({ many }) => ({
  deliveries: many(deliveries),
  invoices: many(invoices),
  payments: many(payments),
}));
export const deliveriesRelations = relations(deliveries, ({ one, many }) => ({
  customer: one(customers, { fields: [deliveries.customerId], references: [customers.id] }),
  items: many(deliveryItems),
}));
export const deliveryItemsRelations = relations(deliveryItems, ({ one }) => ({
  delivery: one(deliveries, { fields: [deliveryItems.deliveryId], references: [deliveries.id] }),
}));
export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  customer: one(customers, { fields: [invoices.customerId], references: [customers.id] }),
  items: many(invoiceItems),
  allocations: many(paymentAllocations),
}));
export const invoiceItemsRelations = relations(invoiceItems, ({ one }) => ({
  invoice: one(invoices, { fields: [invoiceItems.invoiceId], references: [invoices.id] }),
}));
export const paymentsRelations = relations(payments, ({ one, many }) => ({
  customer: one(customers, { fields: [payments.customerId], references: [customers.id] }),
  allocations: many(paymentAllocations),
}));
export const paymentAllocationsRelations = relations(paymentAllocations, ({ one }) => ({
  payment: one(payments, { fields: [paymentAllocations.paymentId], references: [payments.id] }),
  invoice: one(invoices, { fields: [paymentAllocations.invoiceId], references: [invoices.id] }),
}));

export type MilkTypeDb = (typeof milkTypeEnum.enumValues)[number];
export type SessionDb = (typeof sessionEnum.enumValues)[number];
export type ExpenseCategory = (typeof expenseCategoryEnum.enumValues)[number];
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
