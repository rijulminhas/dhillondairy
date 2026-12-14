import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import * as schema from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";

export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.resolve(__dirname, "../../drizzle") });
  return db as unknown as Db;
}

export async function seedOwner(db: Db, email = "owner@test.local") {
  const [u] = await db.insert(schema.users).values({ email, passwordHash: "x", name: "Owner" }).returning();
  await db.insert(schema.dairySettings).values({ ownerId: u.id });
  return u.id;
}
