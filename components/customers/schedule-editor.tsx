"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { setScheduleAction } from "@/app/actions/customers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/components/shared/use-action";
import { formatQty } from "@/lib/format";

type Session = "morning" | "evening";
type Sched = Record<Session, { cow: string; buffalo: string }>;

export function ScheduleEditor({ customerId, schedule }: { customerId: string; schedule: Sched }) {
  const t = useTranslations();
  const { run, pending } = useAction();
  const [values, setValues] = useState<Sched>({
    morning: { cow: formatQty(schedule.morning.cow), buffalo: formatQty(schedule.morning.buffalo) },
    evening: { cow: formatQty(schedule.evening.cow), buffalo: formatQty(schedule.evening.buffalo) },
  });
  const [saving, setSaving] = useState<Session | null>(null);

  function save(session: Session) {
    setSaving(session);
    run(() => setScheduleAction({ customerId, session, ...values[session] }), { success: t("customers.scheduleSaved") });
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t("customers.scheduleHint")}</p>
      {(["morning", "evening"] as const).map((s) => (
        <div key={s} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 sm:grid-cols-[5rem_1fr_1fr_auto]">
          <p className="col-span-3 text-sm font-medium sm:col-span-1 sm:pb-2.5">{t(`common.${s}`)}</p>
          {(["cow", "buffalo"] as const).map((m) => (
            <label key={m} className="space-y-1 text-xs text-muted-foreground">
              {m === "cow" ? t("deliveries.cow") : t("deliveries.buffalo")}
              <Input
                inputMode="decimal"
                aria-label={`${t(`common.${s}`)} ${m}`}
                value={values[s][m]}
                onChange={(e) => setValues((v) => ({ ...v, [s]: { ...v[s], [m]: e.target.value } }))}
              />
            </label>
          ))}
          <Button type="button" variant="outline" disabled={pending && saving === s} onClick={() => save(s)}>
            {pending && saving === s ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      ))}
    </div>
  );
}
