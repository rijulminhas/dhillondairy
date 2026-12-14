import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";
import { requirePageOwner } from "@/lib/auth/guard";
import { isIsoDate, todayIST } from "@/lib/calculations/dates";
import { getDeliverySheet } from "@/services/delivery.service";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { DeliveryGrid } from "@/components/deliveries/delivery-grid";
import { Link } from "@/lib/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

function shiftDay(date: string, delta: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function defaultSession(): "morning" | "evening" {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return hour >= 14 ? "evening" : "morning";
}

export default async function DeliveriesPage({ searchParams }: { searchParams: Promise<{ date?: string; session?: string }> }) {
  const { ownerId, db } = await requirePageOwner();
  const t = await getTranslations();
  const sp = await searchParams;
  const date = sp.date && isIsoDate(sp.date) ? sp.date : todayIST();
  const session = sp.session === "morning" || sp.session === "evening" ? sp.session : defaultSession();
  const rows = await getDeliverySheet(db, ownerId, date, session);

  // Remount the grid whenever saved server data changes so it always reflects stored records.
  const version = rows.map((r) => `${r.customerId}:${r.status}:${r.cow}:${r.buffalo}:${r.notes}:${r.locked}`).join("|");

  return (
    <>
      <PageHeader title={t("deliveries.title")} />
      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("deliveries.noCustomers")}
          action={<Link href="/customers" className={buttonVariants()}>{t("customers.add")}</Link>}
        />
      ) : (
        <DeliveryGrid
          key={`${date}-${session}-${version}`}
          rows={rows}
          date={date}
          session={session}
          shiftedDates={{ prev: shiftDay(date, -1), next: shiftDay(date, 1) }}
        />
      )}
    </>
  );
}
