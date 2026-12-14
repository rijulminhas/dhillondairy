"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { runAction, type ActionResult } from "@/lib/action";
import { customerRateSchema, customerSchema, scheduleSchema } from "@/lib/validations";
import * as customerService from "@/services/customer.service";
import * as pricingService from "@/services/pricing.service";

const idSchema = z.string().uuid();

export async function createCustomerAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ownerId) => {
    const data = customerSchema.parse(input);
    const c = await customerService.createCustomer(getDb(), ownerId, data);
    revalidatePath("/", "layout");
    return { id: c.id };
  });
}

export async function updateCustomerAction(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    await customerService.updateCustomer(getDb(), ownerId, idSchema.parse(id), customerSchema.parse(input));
    revalidatePath("/", "layout");
  });
}

export async function setCustomerActiveAction(id: string, active: boolean): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    await customerService.setCustomerActive(getDb(), ownerId, idSchema.parse(id), active);
    revalidatePath("/", "layout");
  });
}

export async function setCustomerRateAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = customerRateSchema.parse(input);
    await pricingService.setCustomerRate(getDb(), ownerId, d.customerId, d.milkType, d.price, d.effectiveFrom);
    revalidatePath("/", "layout");
  });
}

export async function setScheduleAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = scheduleSchema.parse(input);
    await customerService.setSchedule(getDb(), ownerId, d.customerId, d.session, d.cow, d.buffalo);
    revalidatePath("/", "layout");
  });
}
