"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Ban } from "lucide-react";
import { voidPaymentAction } from "@/app/actions/payments";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useAction } from "@/components/shared/use-action";

export function VoidPaymentButton({ id }: { id: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();
  return (
    <>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={t("payments.voidPayment")} onClick={() => setOpen(true)}><Ban /></Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("payments.voidTitle")}
        description={t("payments.voidBody")}
        confirmLabel={t("payments.voidPayment")}
        reasonLabel={t("payments.voidReason")}
        pending={pending}
        onConfirm={(reason) => run(() => voidPaymentAction({ id, reason }), { success: t("payments.voidedDone"), onSuccess: () => setOpen(false) })}
      />
    </>
  );
}
