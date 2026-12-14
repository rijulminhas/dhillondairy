"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Ban, Download, PlusCircle, RefreshCw, Send, Trash2 } from "lucide-react";
import { z } from "zod";
import {
  addAdjustmentAction, generateInvoiceAction, issueInvoiceAction, removeAdjustmentAction, voidInvoiceAction,
} from "@/app/actions/billing";
import { adjustmentSchema } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormField } from "@/components/shared/form-field";
import { useAction } from "@/components/shared/use-action";

const formSchema = adjustmentSchema.pick({ amount: true, reason: true });
type Values = z.infer<typeof formSchema>;

export function InvoiceActions({
  invoiceId, status, customerId, month, locale,
}: {
  invoiceId: string;
  status: "draft" | "issued" | "void";
  customerId: string;
  month: string;
  locale: string;
}) {
  const t = useTranslations();
  const { run, pending } = useAction();
  const [dialog, setDialog] = useState<"adjust" | "issue" | "void" | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(formSchema),
    defaultValues: { amount: "", reason: "" },
  });
  const err = (m?: string) => (m ? t(m as never) : undefined);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={`/api/invoices/${invoiceId}/pdf?locale=${locale}`}
        className="inline-flex h-10 items-center gap-1.5 rounded-lg border bg-background px-3.5 text-sm font-medium hover:bg-muted"
      >
        <Download className="size-4" /> {t("billing.downloadPdf")}
      </a>
      {status === "draft" && (
        <>
          <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => generateInvoiceAction({ customerId, month }), { success: t("billing.refresh") })}>
            <RefreshCw /> {t("billing.refresh")}
          </Button>
          <Button type="button" variant="outline" onClick={() => setDialog("adjust")}>
            <PlusCircle /> {t("billing.addAdjustment")}
          </Button>
          <Button type="button" onClick={() => setDialog("issue")}>
            <Send /> {t("billing.issue")}
          </Button>
        </>
      )}
      {status !== "void" && (
        <Button type="button" variant="destructive" onClick={() => setDialog("void")}>
          <Ban /> {t("billing.void")}
        </Button>
      )}

      <Dialog open={dialog === "adjust"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("billing.addAdjustment")}</DialogTitle></DialogHeader>
          <form
            noValidate
            className="space-y-3"
            onSubmit={handleSubmit((v) =>
              run(() => addAdjustmentAction({ invoiceId, ...v }), {
                success: t("billing.adjustmentAdded"),
                onSuccess: () => { setDialog(null); reset(); },
              }),
            )}
          >
            <FormField label={`${t("billing.adjustmentAmount")} (₹)`} htmlFor="adj-amount" error={err(errors.amount?.message)}>
              <Input id="adj-amount" inputMode="decimal" placeholder="-50" {...register("amount")} />
            </FormField>
            <FormField label={t("billing.adjustmentReason")} htmlFor="adj-reason" error={err(errors.reason?.message)}>
              <Input id="adj-reason" maxLength={200} {...register("reason")} />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={pending}>{pending ? t("common.saving") : t("common.save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={dialog === "issue"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("billing.issueTitle")}
        description={t("billing.issueBody")}
        confirmLabel={t("billing.issue")}
        destructive={false}
        pending={pending}
        onConfirm={() => run(() => issueInvoiceAction(invoiceId), { success: t("billing.issuedDone"), onSuccess: () => setDialog(null) })}
      />
      <ConfirmDialog
        open={dialog === "void"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={t("billing.voidTitle")}
        description={t("billing.voidBody")}
        confirmLabel={t("billing.void")}
        reasonLabel={t("billing.voidReason")}
        pending={pending}
        onConfirm={(reason) => run(() => voidInvoiceAction({ id: invoiceId, reason }), { success: t("billing.voidedDone"), onSuccess: () => setDialog(null) })}
      />
    </div>
  );
}

export function RemoveAdjustmentButton({ invoiceId, itemId }: { invoiceId: string; itemId: string }) {
  const t = useTranslations();
  const { run, pending } = useAction();
  return (
    <Button type="button" variant="ghost" size="icon-sm" disabled={pending} aria-label={t("billing.removeAdjustment")} onClick={() => run(() => removeAdjustmentAction(invoiceId, itemId))}>
      <Trash2 />
    </Button>
  );
}


