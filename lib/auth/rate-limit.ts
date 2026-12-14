import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { authAttempts } from "@/lib/db/schema";

/** Per-IP limit is strict; the per-email limit is higher so a stranger cannot easily lock the owner out. */
export const LIMIT_PER_IP = 5;
export const LIMIT_PER_EMAIL = 25;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

/** DB-backed login throttling (no Redis): N failures per 15 min per key locks that key for 15 min. */
export async function isLocked(key: string): Promise<boolean> {
  const [row] = await getDb().select().from(authAttempts).where(eq(authAttempts.key, key));
  return !!row?.lockedUntil && row.lockedUntil.getTime() > Date.now();
}

export async function recordFailure(key: string, maxFailures: number) {
  const db = getDb();
  const [row] = await db.select().from(authAttempts).where(eq(authAttempts.key, key));
  const now = new Date();
  if (!row || now.getTime() - row.windowStart.getTime() > WINDOW_MS) {
    await db
      .insert(authAttempts)
      .values({ key, count: 1, windowStart: now, lockedUntil: null })
      .onConflictDoUpdate({ target: authAttempts.key, set: { count: 1, windowStart: now, lockedUntil: null } });
    return;
  }
  const count = row.count + 1;
  await db
    .update(authAttempts)
    .set({ count, lockedUntil: count >= maxFailures ? new Date(now.getTime() + LOCK_MS) : null })
    .where(eq(authAttempts.key, key));
}

export async function clearFailures(key: string) {
  await getDb().delete(authAttempts).where(eq(authAttempts.key, key));
}
