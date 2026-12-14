"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { runAction, type ActionResult } from "@/lib/action";
import { expenseSchema, voidSchema } from "@/lib/validations";
import * as expenseService from "@/services/expense.service";
import { z } from "zod";

export async function createExpenseAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    await expenseService.createExpense(getDb(), ownerId, expenseSchema.parse(input));
    revalidatePath("/", "layout");
  });
}

export async function updateExpenseAction(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    await expenseService.updateExpense(getDb(), ownerId, z.string().uuid().parse(id), expenseSchema.parse(input));
    revalidatePath("/", "layout");
  });
}

export async function voidExpenseAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ownerId) => {
    const d = voidSchema.parse(input);
    await expenseService.voidExpense(getDb(), ownerId, d.id, d.reason);
    revalidatePath("/", "layout");
  });
}
