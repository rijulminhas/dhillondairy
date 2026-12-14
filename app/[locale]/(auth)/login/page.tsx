import Image from "next/image";
import { getTranslations, getLocale } from "next-intl/server";
import { redirect } from "@/lib/i18n/navigation";
import { getOwner } from "@/lib/auth/session";
import { LoginForm } from "@/components/settings/login-form";
import { Card, CardContent } from "@/components/ui/card";

export default async function LoginPage() {
  if (await getOwner()) redirect({ href: "/dashboard", locale: await getLocale() });
  const t = await getTranslations();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-primary px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-primary-foreground">
          <Image src="/icons/icon-192.png" alt="DD" width={72} height={72} className="rounded-2xl shadow-lg" priority />
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight">{t("app.name")}</h1>
            <p className="text-sm opacity-80">{t("app.tagline")}</p>
          </div>
        </div>
        <Card className="shadow-xl">
          <CardContent className="space-y-1 p-6">
            <h2 className="text-lg font-semibold">{t("auth.title")}</h2>
            <p className="pb-4 text-sm text-muted-foreground">{t("auth.subtitle")}</p>
            <LoginForm />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
