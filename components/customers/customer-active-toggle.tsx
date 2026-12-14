"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { UserCheck, UserX } from "lucide-react";
import { setCustomerActiveAction } from "@/app/actions/customers";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useAction } from "@/components/shared/use-action";

export function CustomerActiveToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const { run, pending } = useAction();

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => (isActive ? setOpen(true) : run(() => setCustomerActiveAction(id, true), { success: t("customers.statusChanged") }))}
      >
        {isActive ? <UserX /> : <UserCheck />}
        {isActive ? t("customers.deactivate") : t("customers.activate")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("customers.deactivateTitle")}
        description={t("customers.deactivateBody")}
        confirmLabel={t("customers.deactivate")}
        pending={pending}
        onConfirm={() =>
          run(() => setCustomerActiveAction(id, false), { success: t("customers.statusChanged"), onSuccess: () => setOpen(false) })
        }
      />
    </>
  );
}
