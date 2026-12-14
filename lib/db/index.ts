import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  var __dbClient: ReturnType<typeof postgres> | undefined;
}

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // Neon pooled (PgBouncer) connections do not support prepared statements.
  return postgres(url, { prepare: false, max: Number(process.env.DB_POOL_MAX ?? 5), idle_timeout: 20 });
}

let cached: ReturnType<typeof drizzle<typeof schema>> | undefined;

export function getDb() {
  if (!cached) {
    const client = globalThis.__dbClient ?? createClient();
    if (process.env.NODE_ENV !== "production") globalThis.__dbClient = client;
    cached = drizzle(client, { schema });
  }
  return cached;
}

export { schema };
