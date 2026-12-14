"use server";

import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { loginSchema, passwordChangeSchema } from "@/lib/validations";
import { createSession, destroySession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { LIMIT_PER_EMAIL, LIMIT_PER_IP, clearFailures, isLocked, recordFailure } from "@/lib/auth/rate-limit";
import { runAction, type ActionResult } from "@/lib/action";
import { AppError } from "@/lib/errors";

// Lazily computed dummy hash so unknown emails cost the same as wrong passwords.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("dummy-password-for-timing"));

export async function loginAction(input: { email: string; password: string }): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "errors.generic" };
  const { email, password } = parsed.data;

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
  const keys: [string, number][] = [[`ip:${ip}`, LIMIT_PER_IP], [`email:${email}`, LIMIT_PER_EMAIL]];

  try {
    for (const [k] of keys) if (await isLocked(k)) return { ok: false, error: "errors.tooManyAttempts" };

    const [user] = await getDb().select().from(users).where(eq(users.email, email));
    const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !valid) {
      for (const [k, max] of keys) await recordFailure(k, max);
      return { ok: false, error: "errors.invalidCredentials" };
    }
    for (const [k] of keys) await clearFailures(k);
    await createSession(user.id);
    return { ok: true };
  } catch {
    return { ok: false, error: "errors.generic" };
  }
}

export async function logoutAction(): Promise<void> {
  await destroySession();
}

export async function changePasswordAction(input: { current: string; next: string }): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const { current, next } = passwordChangeSchema.parse(input);
    const db = getDb();
    const [user] = await db.select().from(users).where(eq(users.id, ownerId));
    if (!user || !(await verifyPassword(current, user.passwordHash))) throw new AppError("invalidCredentials");
    await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, ownerId));
  });
}
