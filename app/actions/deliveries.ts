"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { runAction, type ActionResult } from "@/lib/action";
import { deliverySheetSchema } from "@/lib/validations";
import * as deliveryService from "@/services/delivery.service";

/** Idempotent: re-submitting the same sheet updates the same rows (unique customer/date/session). */
export async function saveDeliverySheetAction(input: unknown): Promise<ActionResult<{ saved: number }>> {
  return runAction(async (ownerId) => {
    const d = deliverySheetSchema.parse(input);
    const result = await deliveryService.saveDeliverySheet(
      getDb(),
      ownerId,
      d.date,
      d.session,
      d.entries.map((e) => ({ ...e, cow: e.cow || "0", buffalo: e.buffalo || "0" })),
    );
    revalidatePath("/", "layout");
    return result;
  });
}
