import { config } from "dotenv";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../lib/db/schema";
import type { Db } from "../lib/db/types";
import { createCustomer, setSchedule } from "../services/customer.service";
import { setCustomerRate, setGlobalPrice } from "../services/pricing.service";
import { saveDeliverySheet } from "../services/delivery.service";
import { generateAllInvoices, issueInvoice, listInvoices } from "../services/billing.service";
import { recordPayment } from "../services/payment.service";
import { createExpense } from "../services/expense.service";

config({ path: ".env.local", override: true });
config();

/** DEV ONLY: fills the owner's account with demo data (customers, prices, a month of deliveries, an invoice). */
async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  const email = process.env.SEED_OWNER_EMAIL?.toLowerCase();
  if (!url || !email) throw new Error("Set DATABASE_URL and SEED_OWNER_EMAIL");
  const client = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(client, { schema }) as unknown as Db;
  const [owner] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!owner) throw new Error("Run `npm run db:seed` first");
  const o = owner.id;

  await setGlobalPrice(db, o, "cow", "55", "2026-01-01");
  await setGlobalPrice(db, o, "buffalo", "70", "2026-01-01");
  const rahul = await createCustomer(db, o, { name: "Rahul", phone: "9811111111", address: "Main Chowk", notes: "" });
  const aman = await createCustomer(db, o, { name: "Aman", phone: "9822222222", address: "Gali 2", notes: "Prefers early morning" });
  const raj = await createCustomer(db, o, { name: "राज", phone: "9833333333", address: "Mandi Road", notes: "" });
  await setCustomerRate(db, o, aman.id, "cow", "52", "2026-01-01");
  await setCustomerRate(db, o, raj.id, "buffalo", "68", "2026-01-01");
  await setSchedule(db, o, rahul.id, "morning", "1", "0");
  await setSchedule(db, o, rahul.id, "evening", "0.5", "0.5");
  await setSchedule(db, o, aman.id, "morning", "1", "0");
  await setSchedule(db, o, aman.id, "evening", "1", "0");
  await setSchedule(db, o, raj.id, "morning", "0", "1");

  for (let day = 1; day <= 13; day++) {
    const date = `2026-12-${String(day).padStart(2, "0")}`;
    await saveDeliverySheet(db, o, date, "morning", [
      { customerId: rahul.id, status: "delivered", cow: "1", buffalo: "0", notes: "" },
      { customerId: aman.id, status: day % 5 === 0 ? "skipped" : "delivered", cow: "1", buffalo: "0", notes: "" },
      { customerId: raj.id, status: "delivered", cow: "0", buffalo: "1", notes: "" },
    ]);
    await saveDeliverySheet(db, o, date, "evening", [
      { customerId: rahul.id, status: "delivered", cow: "0.5", buffalo: "0.5", notes: "" },
    ]);
  }
  await generateAllInvoices(db, o, "2026-12");
  const inv = await listInvoices(db, o, { month: "2026-12" });
  await issueInvoice(db, o, inv[0].id);
  await recordPayment(db, o, { customerId: inv[0].customerId, amount: "500", method: "upi", paidOn: "2026-12-10", notes: "" });
  await createExpense(db, o, { title: "Cattle feed", amount: "1800", category: "animal_feed", expenseDate: "2026-12-05" });
  await createExpense(db, o, { title: "Diesel", amount: "450", category: "transportation", expenseDate: "2026-12-08" });
  process.stdout.write("Sample data created.\n");
  await client.end();
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
