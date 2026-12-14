"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { loginSchema } from "@/lib/validations";
import { loginAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";

type Values = { email: string; password: string };

export function LoginForm() {
  const t = useTranslations();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(loginSchema) });

  const err = (m?: string) => (m ? t(m as never) : undefined);

  function onSubmit(values: Values) {
    if (!navigator.onLine) return toast.error(t("errors.offline"));
    start(async () => {
      const res = await loginAction(values);
      if (res.ok) {
        setDone(true);
        window.location.href = "/dashboard"; // full load so the new session cookie applies everywhere
      } else toast.error(t(res.error as never));
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField label={t("auth.email")} htmlFor="email" error={err(errors.email?.message)}>
        <Input id="email" type="email" autoComplete="username" inputMode="email" {...register("email")} aria-invalid={!!errors.email} />
      </FormField>
      <FormField label={t("auth.password")} htmlFor="password" error={err(errors.password?.message)}>
        <Input id="password" type="password" autoComplete="current-password" {...register("password")} aria-invalid={!!errors.password} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={pending || done}>
        {pending || done ? t("auth.signingIn") : t("auth.signIn")}
      </Button>
    </form>
  );
}
