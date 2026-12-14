"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Plus, Pencil } from "lucide-react";
import { customerSchema } from "@/lib/validations";
import { createCustomerAction, updateCustomerAction } from "@/app/actions/customers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/shared/form-field";
import type { ActionResult } from "@/lib/action";
import { useAction } from "@/components/shared/use-action";

type Values = { name: string; phone: string; address: string; notes: string };

export function CustomerFormDialog({ customer }: { customer?: { id: string } & Values }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(customerSchema),
    defaultValues: customer ?? { name: "", phone: "", address: "", notes: "" },
  });
  const err = (m?: string) => (m ? t(m as never) : undefined);

  function onSubmit(values: Values) {
    run(
      async () => (customer ? await updateCustomerAction(customer.id, values) : await createCustomerAction(values)) as ActionResult,
      {
        success: t("customers.saved"),
        onSuccess: () => {
          setOpen(false);
          if (!customer) reset({ name: "", phone: "", address: "", notes: "" });
        },
      },
    );
  }

  return (
    <>
      <Button type="button" variant={customer ? "outline" : "default"} onClick={() => setOpen(true)}>
        {customer ? <Pencil /> : <Plus />}
        {customer ? t("common.edit") : t("customers.add")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{customer ? t("customers.edit") : t("customers.add")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            <FormField label={t("common.name")} htmlFor="c-name" error={err(errors.name?.message)}>
              <Input id="c-name" autoComplete="off" {...register("name")} aria-invalid={!!errors.name} />
            </FormField>
            <FormField label={t("common.phone")} htmlFor="c-phone" error={err(errors.phone?.message)}>
              <Input id="c-phone" type="tel" inputMode="tel" {...register("phone")} aria-invalid={!!errors.phone} />
            </FormField>
            <FormField label={t("common.address")} htmlFor="c-address" error={err(errors.address?.message)}>
              <Textarea id="c-address" rows={2} {...register("address")} />
            </FormField>
            <FormField label={t("customers.notes")} htmlFor="c-notes" error={err(errors.notes?.message)}>
              <Textarea id="c-notes" rows={2} {...register("notes")} />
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
