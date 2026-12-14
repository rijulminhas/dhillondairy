"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <AlertTriangle className="size-10 text-warning" />
      <p className="font-medium">{t("errors.generic")}</p>
      <Button type="button" onClick={reset}>{t("common.retry")}</Button>
    </div>
  );
}
