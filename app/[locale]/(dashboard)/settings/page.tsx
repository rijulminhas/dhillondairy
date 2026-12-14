import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { requirePageOwner } from "@/lib/auth/guard";
import { dairySettings } from "@/lib/db/schema";
import { todayIST } from "@/lib/calculations/dates";
import { formatDate, formatINR } from "@/lib/format";
import { currentGlobalPrices, listGlobalPrices } from "@/services/pricing.service";
import { InstallApp } from "@/components/settings/install-app";
import { PageHeader } from "@/components/shared/page-header";
import { DairyProfileForm, GlobalPricesForm, LanguageSwitcher, PasswordForm } from "@/components/settings/settings-forms";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SettingsPage() {
  const { ownerId, db, locale } = await requirePageOwner();
  const t = await getTranslations();
  const today = todayIST();
  const [settings] = await db.select().from(dairySettings).where(eq(dairySettings.ownerId, ownerId));
  const history = (await listGlobalPrices(db, ownerId)).reverse();
  const current = await currentGlobalPrices(db, ownerId, today);

  return (
    <>
      <PageHeader title={t("settings.title")} actions={<InstallApp />} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>{t("settings.prices")}</CardTitle><p className="text-sm text-muted-foreground">{t("settings.pricesHint")}</p></CardHeader>
          <CardContent className="space-y-4">
            <GlobalPricesForm
              defaults={{ cow: current.cow ?? "", buffalo: current.buffalo ?? "", effectiveFrom: today }}
            />
            <div>
              <h3 className="mb-1 text-sm font-medium">{t("settings.priceHistory")}</h3>
              {history.length === 0 && <p className="text-sm text-muted-foreground">{t("settings.noPrices")}</p>}
              <ul className="num space-y-1 text-sm text-muted-foreground">
                {history.slice(0, 10).map((h) => (
                  <li key={`${h.milkType}-${h.effectiveFrom}`}>
                    {formatDate(h.effectiveFrom, locale)} · {h.milkType === "cow" ? t("common.cowMilk") : t("common.buffaloMilk")} · {formatINR(h.price)}{t("common.perLitre")}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t("settings.profile")}</CardTitle></CardHeader>
          <CardContent>
            <DairyProfileForm defaults={{ dairyName: settings?.dairyName ?? "", ownerName: settings?.ownerName ?? "", phone: settings?.phone ?? "", address: settings?.address ?? "" }} />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>{t("settings.language")}</CardTitle></CardHeader>
            <CardContent><LanguageSwitcher current={locale === "hi" ? "hi" : "en"} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t("settings.security")}</CardTitle></CardHeader>
            <CardContent><PasswordForm /></CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
