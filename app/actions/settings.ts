"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { dairySettings } from "@/lib/db/schema";
import { runAction, type ActionResult } from "@/lib/action";
import { globalPricesSchema, settingsSchema } from "@/lib/validations";
import * as pricingService from "@/services/pricing.service";

export async function saveDairyProfileAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = settingsSchema.parse(input);
    await getDb().update(dairySettings).set({ ...d, updatedAt: new Date() }).where(eq(dairySettings.ownerId, ownerId));
    revalidatePath("/", "layout");
  });
}

export async function saveGlobalPricesAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = globalPricesSchema.parse(input);
    const db = getDb();
    await db.transaction(async (tx) => {
      await pricingService.setGlobalPrice(tx, ownerId, "cow", d.cow, d.effectiveFrom);
      await pricingService.setGlobalPrice(tx, ownerId, "buffalo", d.buffalo, d.effectiveFrom);
    });
    revalidatePath("/", "layout");
  });
}

export async function saveLanguageAction(language: string): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    if (language !== "en" && language !== "hi") return;
    await getDb().update(dairySettings).set({ language }).where(eq(dairySettings.ownerId, ownerId));
  });
}
