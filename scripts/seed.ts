import { config } from "dotenv";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import { hashPassword } from "../lib/auth/password";
import { dairySettings, users } from "../lib/db/schema";

config({ path: ".env.local", override: true });
config();

/** Creates the first owner account + settings row. Prices are NOT seeded: the owner sets them in Settings. */
async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  const email = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_OWNER_PASSWORD;
  const name = process.env.SEED_OWNER_NAME?.trim() || "Owner";
  if (!url || !email || !password) throw new Error("Set DATABASE_URL, SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD");
  if (password.length < 10) throw new Error("SEED_OWNER_PASSWORD must be at least 10 characters");

  const client = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(client);
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) {
    process.stdout.write(`Owner ${email} already exists. Nothing to do.\n`);
  } else {
    const [u] = await db.insert(users).values({ email, name, passwordHash: await hashPassword(password) }).returning();
    await db.insert(dairySettings).values({ ownerId: u.id, ownerName: name });
    process.stdout.write(`Created owner ${email}.\n`);
  }
  await client.end();
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
