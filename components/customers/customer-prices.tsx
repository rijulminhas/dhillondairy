"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Tag, Undo2 } from "lucide-react";
import { setCustomerRateAction } from "@/app/actions/customers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormField } from "@/components/shared/form-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAction } from "@/components/shared/use-action";
import { formatINR } from "@/lib/format";

type Milk = "cow" | "buffalo";
export interface PriceView {
  price: string | null;
  source: "custom" | "default" | null;
}

export function CustomerPrices({
  customerId,
  prices,
  today,
}: {
  customerId: string;
  prices: Record<Milk, PriceView>;
  today: string;
}) {
  const t = useTranslations();
  const { run, pending } = useAction();
  const [editing, setEditing] = useState<Milk | null>(null);
  const [removing, setRemoving] = useState<Milk | null>(null);
  const [price, setPrice] = useState("");
  const [from, setFrom] = useState(today);
  const [error, setError] = useState<string>();

  function openEdit(m: Milk) {
    setPrice(prices[m].source === "custom" ? (prices[m].price ?? "") : "");
    setFrom(today);
    setError(undefined);
    setEditing(m);
  }

  function save() {
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(price) || Number(price) <= 0) return setError(t("validation.invalidNumber"));
    run(() => setCustomerRateAction({ customerId, milkType: editing, price, effectiveFrom: from }), {
      success: t("customers.priceSaved"),
      onSuccess: () => setEditing(null),
    });
  }

  return (
    <div className="space-y-3">
      {(["cow", "buffalo"] as const).map((m) => {
        const p = prices[m];
        return (
          <div key={m} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-3">
            <div>
              <p className="text-sm text-muted-foreground">{m === "cow" ? t("common.cowMilk") : t("common.buffaloMilk")}</p>
              <p className="num text-lg font-semibold">
                {p.price ? `${formatINR(p.price)}${t("common.perLitre")}` : t("customers.priceNotSet")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {p.source && (
                <StatusBadge tone={p.source}>{p.source === "custom" ? t("customers.customPrice") : t("customers.defaultPrice")}</StatusBadge>
              )}
              <Button type="button" size="sm" variant="outline" onClick={() => openEdit(m)}>
                <Tag /> {t("customers.setCustomPrice")}
              </Button>
              {p.source === "custom" && (
                <Button type="button" size="sm" variant="ghost" onClick={() => { setFrom(today); setRemoving(m); }}>
                  <Undo2 /> {t("customers.removeCustomPrice")}
                </Button>
              )}
            </div>
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">{t("customers.pricesHint")}</p>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("customers.setCustomPrice")} — {editing === "cow" ? t("common.cowMilk") : t("common.buffaloMilk")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label={`${t("customers.price")} (₹)`} htmlFor="cp-price" error={error}>
              <Input id="cp-price" inputMode="decimal" value={price} onChange={(e) => { setPrice(e.target.value); setError(undefined); }} />
            </FormField>
            <FormField label={t("customers.effectiveFrom")} htmlFor="cp-from">
              <Input id="cp-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
            <Button type="button" disabled={pending || !from} onClick={save}>{pending ? t("common.saving") : t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t("customers.removeConfirmTitle")}
        description={t("customers.removeConfirmBody")}
        confirmLabel={t("customers.removeCustomPrice")}
        destructive={false}
        pending={pending}
        onConfirm={() =>
          run(() => setCustomerRateAction({ customerId, milkType: removing, price: null, effectiveFrom: today }), {
            success: t("customers.priceSaved"),
            onSuccess: () => setRemoving(null),
          })
        }
      />
    </div>
  );
}
