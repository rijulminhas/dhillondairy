"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { useRouter, usePathname } from "@/lib/i18n/navigation";
import { changePasswordAction } from "@/app/actions/auth";
import { saveDairyProfileAction, saveGlobalPricesAction, saveLanguageAction } from "@/app/actions/settings";
import { globalPricesSchema, passwordChangeSchema, settingsSchema } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { useAction } from "@/components/shared/use-action";
import { cn } from "@/lib/utils";

export function DairyProfileForm({ defaults }: { defaults: z.input<typeof settingsSchema> }) {
  const t = useTranslations();
  const { run, pending } = useAction();
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof settingsSchema>>({ resolver: zodResolver(settingsSchema), defaultValues: defaults });
  const err = (m?: string) => (m ? t(m as never) : undefined);
  return (
    <form noValidate className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit((v) => run(() => saveDairyProfileAction(v), { success: t("settings.saved") }))}>
      <FormField label={t("settings.dairyName")} htmlFor="s-name" error={err(errors.dairyName?.message)}><Input id="s-name" {...register("dairyName")} /></FormField>
      <FormField label={t("settings.ownerName")} htmlFor="s-owner" error={err(errors.ownerName?.message)}><Input id="s-owner" {...register("ownerName")} /></FormField>
      <FormField label={t("settings.phone")} htmlFor="s-phone" error={err(errors.phone?.message)}><Input id="s-phone" type="tel" inputMode="tel" {...register("phone")} /></FormField>
      <FormField label={t("settings.address")} htmlFor="s-address" error={err(errors.address?.message)}><Textarea id="s-address" rows={2} {...register("address")} /></FormField>
      <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? t("common.saving") : t("common.save")}</Button></div>
    </form>
  );
}

export function GlobalPricesForm({ defaults }: { defaults: z.input<typeof globalPricesSchema> }) {
  const t = useTranslations();
  const { run, pending } = useAction();
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof globalPricesSchema>>({ resolver: zodResolver(globalPricesSchema), defaultValues: defaults });
  const err = (m?: string) => (m ? t(m as never) : undefined);
  return (
    <form noValidate className="grid gap-3 sm:grid-cols-3" onSubmit={handleSubmit((v) => run(() => saveGlobalPricesAction(v), { success: t("settings.pricesSaved") }))}>
      <FormField label={t("settings.cowPrice")} htmlFor="g-cow" error={err(errors.cow?.message)}><Input id="g-cow" inputMode="decimal" {...register("cow")} /></FormField>
      <FormField label={t("settings.buffaloPrice")} htmlFor="g-buf" error={err(errors.buffalo?.message)}><Input id="g-buf" inputMode="decimal" {...register("buffalo")} /></FormField>
      <FormField label={t("settings.effectiveFrom")} htmlFor="g-from" error={err(errors.effectiveFrom?.message)}><Input id="g-from" type="date" {...register("effectiveFrom")} /></FormField>
      <div className="sm:col-span-3"><Button type="submit" disabled={pending}>{pending ? t("common.saving") : t("common.save")}</Button></div>
    </form>
  );
}

export function LanguageSwitcher({ current }: { current: "en" | "hi" }) {
  const t = useTranslations("settings");
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);

  async function choose(locale: "en" | "hi") {
    if (locale === current || busy) return;
    setBusy(true);
    await saveLanguageAction(locale); // remembered per owner; the NEXT_LOCALE cookie keeps it across sessions
    router.replace(pathname, { locale });
  }

  return (
    <div className="space-y-2">
      <div className="inline-flex rounded-lg border bg-muted p-0.5" role="radiogroup" aria-label={t("language")}>
        {(["en", "hi"] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={current === l}
            disabled={busy}
            onClick={() => choose(l)}
            className={cn("min-h-10 rounded-md px-5 text-sm font-medium", current === l ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
          >
            {l === "en" ? t("english") : t("hindi")}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("languageHint")}</p>
    </div>
  );
}

export function PasswordForm() {
  const t = useTranslations();
  const { run, pending } = useAction();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<z.input<typeof passwordChangeSchema>>({ resolver: zodResolver(passwordChangeSchema), defaultValues: { current: "", next: "" } });
  const err = (m?: string) => (m ? t(m as never) : undefined);
  return (
    <form noValidate className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit((v) => run(() => changePasswordAction(v), { success: t("settings.passwordChanged"), onSuccess: () => reset() }))}>
      <FormField label={t("settings.currentPassword")} htmlFor="pw-cur" error={err(errors.current?.message)}><Input id="pw-cur" type="password" autoComplete="current-password" {...register("current")} /></FormField>
      <FormField label={t("settings.newPassword")} htmlFor="pw-new" error={err(errors.next?.message)}><Input id="pw-new" type="password" autoComplete="new-password" {...register("next")} /></FormField>
      <div className="sm:col-span-2"><Button type="submit" variant="outline" disabled={pending}>{pending ? t("common.saving") : t("settings.changePassword")}</Button></div>
    </form>
  );
}
