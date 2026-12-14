"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { runAction, type ActionResult } from "@/lib/action";
import { paymentSchema, voidSchema } from "@/lib/validations";
import * as paymentService from "@/services/payment.service";

export async function recordPaymentAction(input: unknown): Promise<ActionResult<{ advanceKept: string }>> {
  return runAction(async (ownerId) => {
    const d = paymentSchema.parse(input);
    const r = await paymentService.recordPayment(getDb(), ownerId, d);
    revalidatePath("/", "layout");
    return { advanceKept: r.advanceKept };
  });
}

export async function voidPaymentAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = voidSchema.parse(input);
    await paymentService.voidPayment(getDb(), ownerId, d.id, d.reason);
    revalidatePath("/", "layout");
  });
}
