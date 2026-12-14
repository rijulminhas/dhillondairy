import "server-only";
import { ZodError } from "zod";
import { AppError } from "@/lib/errors";
import { UnauthorizedError, requireOwnerId } from "@/lib/auth/session";

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

/**
 * Wraps every Server Action: authenticates the owner server-side, converts business/validation
 * errors into translation keys, and never leaks internal error details to the browser.
 */
export async function runAction<T = undefined>(
  fn: (ownerId: string) => Promise<T | void>,
): Promise<ActionResult<T>> {
  try {
    const ownerId = await requireOwnerId();
    const data = (await fn(ownerId)) as T | undefined;
    return { ok: true, data };
  } catch (e) {
    if (e instanceof UnauthorizedError) return { ok: false, error: "errors.unauthorized" };
    if (e instanceof AppError) return { ok: false, error: `errors.${e.code}` };
    if (e instanceof ZodError) return { ok: false, error: e.issues[0]?.message ?? "errors.generic" };
    return { ok: false, error: "errors.generic" };
  }
}
