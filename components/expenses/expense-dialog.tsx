"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Pencil, Plus } from "lucide-react";
import { z } from "zod";
import { createExpenseAction, updateExpenseAction } from "@/app/actions/expenses";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { expenseSchema } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField, selectClass } from "@/components/shared/form-field";
import { useAction } from "@/components/shared/use-action";

type Values = z.input<typeof expenseSchema>;

export function ExpenseDialog({ expense, today }: { expense?: { id: string } & Values; today: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();
  const blank: Values = { title: "", amount: "", category: "animal_feed", expenseDate: today };
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(expenseSchema),
    defaultValues: expense ?? blank,
  });
  const err = (m?: string) => (m ? t(m as never) : undefined);

  return (
    <>
      {expense ? (
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t("expenses.edit")} onClick={() => setOpen(true)}><Pencil /></Button>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}><Plus /> {t("expenses.add")}</Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{expense ? t("expenses.edit") : t("expenses.add")}</DialogTitle></DialogHeader>
          <form
            noValidate
            className="space-y-3"
            onSubmit={handleSubmit((v) =>
              run(() => (expense ? updateExpenseAction(expense.id, v) : createExpenseAction(v)), {
                success: t("expenses.saved"),
                onSuccess: () => { setOpen(false); if (!expense) reset(blank); },
              }),
            )}
          >
            <FormField label={t("expenses.expenseTitle")} htmlFor="e-title" error={err(errors.title?.message)}>
              <Input id="e-title" maxLength={150} {...register("title")} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label={`${t("common.amount")} (₹)`} htmlFor="e-amount" error={err(errors.amount?.message)}>
                <Input id="e-amount" inputMode="decimal" {...register("amount")} />
              </FormField>
              <FormField label={t("expenses.date")} htmlFor="e-date" error={err(errors.expenseDate?.message)}>
                <Input id="e-date" type="date" {...register("expenseDate")} />
              </FormField>
            </div>
            <FormField label={t("expenses.category")} htmlFor="e-cat">
              <select id="e-cat" className={selectClass} {...register("category")}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`expenses.categories.${c}`)}</option>)}
              </select>
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={pending}>{pending ? t("common.saving") : t("common.save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
