"use client";

import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { recordPaymentAction } from "@/app/actions/payments";
import { paymentSchema } from "@/lib/validations";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField, selectClass } from "@/components/shared/form-field";
import { useAction } from "@/components/shared/use-action";
import { z } from "zod";

type Values = z.input<typeof paymentSchema>;

export interface OpenInvoiceOption { id: string; customerId: string; label: string; balance: string }
export interface CustomerOption { id: string; name: string; outstanding: string; advance: string }

export function PaymentForm({
  customers, openInvoices, today, defaultCustomerId,
}: {
  customers: CustomerOption[];
  openInvoices: OpenInvoiceOption[];
  today: string;
  defaultCustomerId?: string;
}) {
  const t = useTranslations();
  const { run, pending } = useAction();
  const { register, handleSubmit, control, reset, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { customerId: defaultCustomerId ?? "", amount: "", method: "cash", paidOn: today, notes: "", invoiceId: null },
  });
  const customerId = useWatch({ control, name: "customerId" });
  const selected = customers.find((c) => c.id === customerId);
  const invoices = useMemo(() => openInvoices.filter((i) => i.customerId === customerId), [openInvoices, customerId]);
  const err = (m?: string) => (m ? t(m as never) : undefined);

  function onSubmit(v: Values) {
    run(() => recordPaymentAction({ ...v, invoiceId: v.invoiceId || null }), {
      success: (d) =>
        d && Number(d.advanceKept) > 0
          ? `${t("payments.recorded")} · ${t("payments.advanceKept", { amount: formatINR(d.advanceKept) })}`
          : t("payments.recorded"),
      onSuccess: () => reset({ customerId, amount: "", method: v.method, paidOn: v.paidOn, notes: "", invoiceId: null }),
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>{t("payments.record")}</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label={t("payments.customer")} htmlFor="p-customer" error={err(errors.customerId ? "validation.required" : undefined)}>
              <select
                id="p-customer"
                className={selectClass}
                {...register("customerId", { onChange: () => setValue("invoiceId", null) })}
              >
                <option value="">{t("payments.selectCustomer")}</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </FormField>
            {selected && (
              <p className="num mt-1.5 text-xs text-muted-foreground">
                {t("payments.currentBalance")}: <b className="text-warning">{formatINR(selected.outstanding)}</b> · {t("customers.advanceCredit")}: <b className="text-success">{formatINR(selected.advance)}</b>
              </p>
            )}
          </div>
          <FormField label={`${t("payments.amount")} (₹)`} htmlFor="p-amount" error={err(errors.amount?.message)}>
            <Input id="p-amount" inputMode="decimal" autoComplete="off" {...register("amount")} aria-invalid={!!errors.amount} />
          </FormField>
          <FormField label={t("payments.paidOn")} htmlFor="p-date" error={err(errors.paidOn?.message)}>
            <Input id="p-date" type="date" {...register("paidOn")} />
          </FormField>
          <FormField label={t("payments.method")} htmlFor="p-method">
            <Controller
              control={control}
              name="method"
              render={({ field }) => (
                <div className="grid grid-cols-3 gap-1 rounded-lg border bg-muted p-0.5" role="radiogroup" aria-label={t("payments.method")}>
                  {(["cash", "upi", "bank"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={field.value === m}
                      onClick={() => field.onChange(m)}
                      className={`min-h-9 rounded-md text-sm font-medium ${field.value === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                    >
                      {t(`payments.${m}`)}
                    </button>
                  ))}
                </div>
              )}
            />
          </FormField>
          <FormField label={t("payments.applyTo")} htmlFor="p-invoice" hint={t("payments.allocationHint")}>
            <select id="p-invoice" className={selectClass} disabled={!customerId} {...register("invoiceId")}>
              <option value="">{t("payments.applyOldest")}</option>
              {invoices.map((i) => <option key={i.id} value={i.id}>{i.label} — {formatINR(i.balance)}</option>)}
            </select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label={t("payments.notes")} htmlFor="p-notes" error={err(errors.notes?.message)}>
              <Textarea id="p-notes" rows={2} {...register("notes")} />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
              {pending ? t("common.saving") : t("payments.record")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
