import { getTranslations } from "next-intl/server";
import { Search, Users } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { requirePageOwner } from "@/lib/auth/guard";
import { formatINR } from "@/lib/format";
import { listCustomers } from "@/services/customer.service";
import { getOutstandingByCustomer } from "@/services/ledger.service";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { selectClass } from "@/components/shared/form-field";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { ownerId, db } = await requirePageOwner();
  const t = await getTranslations();
  const sp = await searchParams;
  const status = sp.status === "inactive" || sp.status === "all" ? sp.status : "active";
  const q = (sp.q ?? "").slice(0, 100);

  const [customers, outstanding] = await Promise.all([
    listCustomers(db, ownerId, { search: q, status }),
    getOutstandingByCustomer(db, ownerId),
  ]);
  const owed = new Map(outstanding.map((o) => [o.customerId, o.outstanding]));

  return (
    <>
      <PageHeader title={t("customers.title")} actions={<CustomerFormDialog />} />

      <form method="get" className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder={t("customers.searchPlaceholder")} className="pl-9" aria-label={t("common.search")} />
        </div>
        <select name="status" defaultValue={status} className={`${selectClass} w-auto`} aria-label={t("common.status")}>
          <option value="active">{t("common.active")}</option>
          <option value="inactive">{t("common.inactive")}</option>
          <option value="all">{t("common.all")}</option>
        </select>
        <Button type="submit" variant="outline">{t("common.search")}</Button>
      </form>

      {customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={q ? t("common.noResults") : t("customers.empty")}
          hint={q ? undefined : t("customers.emptyHint")}
        />
      ) : (
        <Card className="divide-y p-0">
          {customers.map((c) => (
            <Link key={c.id} href={`/customers/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-foreground">
                {c.name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{c.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{c.phone || "—"}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                {c.isActive === 0 && <StatusBadge tone="inactive">{t("common.inactive")}</StatusBadge>}
                {owed.has(c.id) && <span className="num text-sm font-medium text-warning">{formatINR(owed.get(c.id)!)}</span>}
              </span>
            </Link>
          ))}
        </Card>
      )}
    </>
  );
}
