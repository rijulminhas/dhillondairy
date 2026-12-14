"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { runAction, type ActionResult } from "@/lib/action";
import { adjustmentSchema, customerMonthSchema, monthSchema, voidSchema } from "@/lib/validations";
import * as billing from "@/services/billing.service";

const idSchema = z.string().uuid();

export async function generateInvoiceAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ownerId) => {
    const d = customerMonthSchema.parse(input);
    const id = await billing.generateInvoice(getDb(), ownerId, d.customerId, d.month);
    revalidatePath("/", "layout");
    return { id };
  });
}

export async function generateAllInvoicesAction(input: unknown): Promise<ActionResult<{ created: number; skipped: number }>> {
  return runAction(async (ownerId) => {
    const d = monthSchema.parse(input);
    const r = await billing.generateAllInvoices(getDb(), ownerId, d.month);
    revalidatePath("/", "layout");
    return r;
  });
}

export async function issueInvoiceAction(id: string): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    await billing.issueInvoice(getDb(), ownerId, idSchema.parse(id));
    revalidatePath("/", "layout");
  });
}

export async function voidInvoiceAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = voidSchema.parse(input);
    await billing.voidInvoice(getDb(), ownerId, d.id, d.reason);
    revalidatePath("/", "layout");
  });
}

export async function addAdjustmentAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = adjustmentSchema.parse(input);
    await billing.addAdjustment(getDb(), ownerId, d.invoiceId, d.amount, d.reason);
    revalidatePath("/", "layout");
  });
}

export async function removeAdjustmentAction(invoiceId: string, itemId: string): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    await billing.removeAdjustment(getDb(), ownerId, idSchema.parse(invoiceId), idSchema.parse(itemId));
    revalidatePath("/", "layout");
  });
}
