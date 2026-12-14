"use client";

import { useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";

/**
 * Runs a Server Action with: offline guard (never claims success without server confirmation),
 * a pending flag to block double submits, translated error toasts, and a server-data refresh.
 */
export function useAction() {
  const t = useTranslations();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    <T,>(
      fn: () => Promise<ActionResult<T>>,
      opts: { success?: string | ((data?: T) => string); onSuccess?: (data?: T) => void } = {},
    ) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        toast.error(t("errors.offline"));
        return;
      }
      startTransition(async () => {
        try {
          const res = await fn();
          if (res.ok) {
            const msg = typeof opts.success === "function" ? opts.success(res.data) : opts.success;
            if (msg) toast.success(msg);
            opts.onSuccess?.(res.data);
            router.refresh();
          } else {
            toast.error(t(res.error as never));
          }
        } catch {
          toast.error(t("errors.generic"));
        }
      });
    },
    [router, t],
  );

  return { run, pending };
}
