"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Ban } from "lucide-react";
import { voidExpenseAction } from "@/app/actions/expenses";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useAction } from "@/components/shared/use-action";

export function VoidExpenseButton({ id }: { id: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();
  return (
    <>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={t("expenses.void")} onClick={() => setOpen(true)}><Ban /></Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("expenses.voidTitle")}
        description={t("expenses.voidBody")}
        confirmLabel={t("expenses.void")}
        reasonLabel={t("expenses.voidReason")}
        pending={pending}
        onConfirm={(reason) => run(() => voidExpenseAction({ id, reason }), { success: t("expenses.voidedDone"), onSuccess: () => setOpen(false) })}
      />
    </>
  );
}
