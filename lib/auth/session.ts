import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";

export const SESSION_COOKIE = "dd_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (min 32 characters)");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Verified user id from the signed cookie, or null. The id never comes from the browser body. */
async function readUserId(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Server-side session validation: signature + the user must still exist in the database. */
export const getOwner = cache(async () => {
  const id = await readUserId();
  if (!id) return null;
  const [u] = await getDb().select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.id, id));
  return u ?? null;
});

export class UnauthorizedError extends Error {
  constructor() {
    super("unauthorized");
  }
}

/** Use at the top of every Server Action / Route Handler. Returns the owner id used to scope all queries. */
export async function requireOwnerId(): Promise<string> {
  const owner = await getOwner();
  if (!owner) throw new UnauthorizedError();
  return owner.id;
}
