"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FilePlus2 } from "lucide-react";
import { generateAllInvoicesAction, generateInvoiceAction } from "@/app/actions/billing";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/shared/use-action";

export function GenerateAllButton({ month, disabled }: { month: string; disabled?: boolean }) {
  const t = useTranslations();
  const { run, pending } = useAction();
  return (
    <Button
      type="button"
      disabled={pending || disabled}
      onClick={() => run(() => generateAllInvoicesAction({ month }), { success: (d) => t("billing.created", { created: d?.created ?? 0 }) })}
    >
      <FilePlus2 /> {pending ? t("common.saving") : t("billing.generateAll")}
    </Button>
  );
}

export function GenerateOneButton({ month, customerId }: { month: string; customerId: string }) {
  const t = useTranslations();
  const router = useRouter();
  const { run, pending } = useAction();
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        run(() => generateInvoiceAction({ month, customerId }), {
          onSuccess: (d) => d && router.push(`/billing/${d.id}`),
        })
      }
    >
      {pending ? t("common.saving") : t("billing.generate")}
    </Button>
  );
}
