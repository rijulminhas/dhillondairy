import "server-only";
import { getLocale } from "next-intl/server";
import { redirect } from "@/lib/i18n/navigation";
import { getOwner } from "./session";
import { getDb } from "@/lib/db";

/** Page-level authorization: validates the session server-side and returns the scoped context. */
export async function requirePageOwner() {
  const owner = await getOwner();
  const locale = await getLocale();
  if (!owner) redirect({ href: "/login", locale });
  return { ownerId: owner!.id, owner: owner!, db: getDb(), locale };
}
