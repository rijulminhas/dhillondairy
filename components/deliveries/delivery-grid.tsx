"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Lock, Minus, Plus, StickyNote, WifiOff } from "lucide-react";
import { saveDeliverySheetAction } from "@/app/actions/deliveries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAction } from "@/components/shared/use-action";
import { useOnline } from "@/components/layout/offline-indicator";
import { cn } from "@/lib/utils";
import { dec, lineAmount, roundQty, sumMoney } from "@/lib/calculations/money";
import { formatINR, formatLitres, formatQty } from "@/lib/format";
import type { SheetRow } from "@/services/delivery.service";

type Status = "pending" | "delivered" | "skipped";
interface RowState {
  status: Status;
  cow: string;
  buffalo: string;
  notes: string;
}

const clean = (v: string) => v.replace(/[^\d.]/g, "");
const isQty = (v: string) => v === "" || /^\d{1,4}(\.\d{0,3})?$/.test(v);

function toState(r: SheetRow): RowState {
  return { status: r.status, cow: formatQty(r.cow), buffalo: formatQty(r.buffalo), notes: r.notes };
}
const same = (a: RowState, b: RowState) =>
  a.status === b.status && a.notes === b.notes && (a.status !== "delivered" || (dec(a.cow || 0).eq(dec(b.cow || 0)) && dec(a.buffalo || 0).eq(dec(b.buffalo || 0))));

export function DeliveryGrid({
  rows,
  date,
  session,
  shiftedDates,
}: {
  rows: SheetRow[];
  date: string;
  session: "morning" | "evening";
  shiftedDates: { prev: string; next: string };
}) {
  const t = useTranslations();
  const router = useRouter();
  const online = useOnline();
  const { run, pending } = useAction();
  const initial = useMemo(() => Object.fromEntries(rows.map((r) => [r.customerId, toState(r)])), [rows]);
  const [state, setState] = useState<Record<string, RowState>>(initial);
  const [noteOpen, setNoteOpen] = useState<Record<string, boolean>>({});

  const patch = (id: string, p: Partial<RowState>) => setState((s) => ({ ...s, [id]: { ...s[id], ...p } }));
  const go = (d: string, s: string) => router.replace(`?date=${d}&session=${s}`);

  function step(id: string, milk: "cow" | "buffalo", delta: number) {
    const cur = dec(state[id][milk] || 0).plus(delta);
    patch(id, { [milk]: formatQty(cur.lt(0) ? 0 : cur.toString()) });
  }

  function rowProblem(r: SheetRow, s: RowState): "price" | "qty" | null {
    if (s.status !== "delivered") return null;
    const cow = dec(s.cow || 0), buf = dec(s.buffalo || 0);
    if (cow.lte(0) && buf.lte(0)) return "qty";
    if ((cow.gt(0) && !r.prices.cow) || (buf.gt(0) && !r.prices.buffalo)) return "price";
    return null;
  }

  const editable = rows.filter((r) => !r.locked);
  const dirty = editable.filter((r) => state[r.customerId].status !== "pending" && !same(state[r.customerId], initial[r.customerId]));
  const problems = dirty.filter((r) => rowProblem(r, state[r.customerId]));

  const totals = rows.reduce(
    (acc, r) => {
      const s = state[r.customerId];
      if (s.status === "delivered") {
        acc.delivered++;
        acc.cow = acc.cow.plus(dec(s.cow || 0));
        acc.buffalo = acc.buffalo.plus(dec(s.buffalo || 0));
        const lines: string[] = [];
        if (r.prices.cow) lines.push(lineAmount(s.cow || 0, r.prices.cow.price));
        if (r.prices.buffalo) lines.push(lineAmount(s.buffalo || 0, r.prices.buffalo.price));
        acc.amounts.push(...lines);
      } else if (s.status === "skipped") acc.skipped++;
      else acc.pending++;
      return acc;
    },
    { delivered: 0, skipped: 0, pending: 0, cow: dec(0), buffalo: dec(0), amounts: [] as string[] },
  );

  function markAll() {
    setState((cur) => {
      const next = { ...cur };
      for (const r of editable) {
        if (cur[r.customerId].status === "pending") {
          next[r.customerId] = { ...cur[r.customerId], status: "delivered", cow: formatQty(r.scheduled.cow), buffalo: formatQty(r.scheduled.buffalo) };
        }
      }
      return next;
    });
  }

  function save() {
    run(
      () =>
        saveDeliverySheetAction({
          date,
          session,
          entries: dirty.map((r) => {
            const s = state[r.customerId];
            return { customerId: r.customerId, status: s.status, cow: roundQty(s.cow || "0"), buffalo: roundQty(s.buffalo || "0"), notes: s.notes };
          }),
        }),
      { success: (d) => t("deliveries.saved", { count: d?.saved ?? 0 }) },
    );
  }

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-3 p-3">
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="icon" aria-label="Previous day" onClick={() => go(shiftedDates.prev, session)}><ChevronLeft /></Button>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && go(e.target.value, session)}
            className="h-10 rounded-lg border border-input bg-card px-2 text-sm"
            aria-label={t("deliveries.date")}
          />
          <Button type="button" variant="outline" size="icon" aria-label="Next day" onClick={() => go(shiftedDates.next, session)}><ChevronRight /></Button>
        </div>
        <div className="flex rounded-lg border bg-muted p-0.5" role="tablist" aria-label={t("deliveries.session")}>
          {(["morning", "evening"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={session === s}
              onClick={() => go(date, s)}
              className={cn("min-h-9 rounded-md px-4 text-sm font-medium", session === s ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground")}
            >
              {t(`common.${s}`)}
            </button>
          ))}
        </div>
        <Button type="button" variant="outline" className="ml-auto" onClick={markAll}>
          {t("deliveries.markAllDelivered")}
        </Button>
      </Card>

      <div className="space-y-3">
        {rows.map((r) => {
          const s = state[r.customerId];
          const problem = rowProblem(r, s);
          const rowAmount =
            s.status === "delivered"
              ? sumMoney([
                  r.prices.cow ? lineAmount(s.cow || 0, r.prices.cow.price) : "0",
                  r.prices.buffalo ? lineAmount(s.buffalo || 0, r.prices.buffalo.price) : "0",
                ])
              : "0";
          const isDirty = !r.locked && s.status !== "pending" && !same(s, initial[r.customerId]);
          return (
            <Card key={r.customerId} className={cn("gap-3 p-3 md:p-4", isDirty && "ring-2 ring-ring/60")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.name}</p>
                  {!r.isActive && <StatusBadge tone="inactive">{t("common.inactive")}</StatusBadge>}
                  {r.locked && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Lock className="size-3" /> {t("deliveries.lockedHint")}
                    </span>
                  )}
                </div>
                <div className="flex gap-1" role="group" aria-label={t("common.status")}>
                  {(["delivered", "skipped"] as const).map((st) => (
                    <Button
                      key={st}
                      type="button"
                      size="sm"
                      disabled={r.locked}
                      variant={s.status === st ? (st === "delivered" ? "default" : "secondary") : "outline"}
                      className="min-h-9 px-3"
                      aria-pressed={s.status === st}
                      onClick={() =>
                        patch(r.customerId, st === "delivered" && s.status !== "delivered" && dec(s.cow || 0).eq(0) && dec(s.buffalo || 0).eq(0)
                          ? { status: st, cow: formatQty(r.scheduled.cow), buffalo: formatQty(r.scheduled.buffalo) }
                          : { status: st })
                      }
                    >
                      {t(`deliveries.${st}`)}
                    </Button>
                  ))}
                </div>
              </div>

              {s.status === "delivered" && (
                <div className="grid grid-cols-2 gap-3">
                  {(["cow", "buffalo"] as const).map((m) => {
                    const price = r.prices[m];
                    return (
                      <div key={m} className="space-y-1">
                        <div className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
                          <span>{t(`deliveries.${m}`)}</span>
                          {price ? (
                            <span className="num">{formatINR(price.price)}{t("common.perLitre")} · {price.source === "custom" ? t("customers.customPrice") : t("customers.defaultPrice")}</span>
                          ) : (
                            <span className="font-medium text-destructive">{t("deliveries.missingPrice")}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button type="button" variant="outline" size="icon" aria-label="−0.5" disabled={r.locked} onClick={() => step(r.customerId, m, -0.5)}><Minus /></Button>
                          <Input
                            inputMode="decimal"
                            className="num text-center"
                            aria-label={`${r.name} ${t(`common.${m}`)}`}
                            disabled={r.locked}
                            value={s[m]}
                            onChange={(e) => {
                              const v = clean(e.target.value);
                              if (isQty(v)) patch(r.customerId, { [m]: v });
                            }}
                            onFocus={(e) => e.target.select()}
                          />
                          <Button type="button" variant="outline" size="icon" aria-label="+0.5" disabled={r.locked} onClick={() => step(r.customerId, m, 0.5)}><Plus /></Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {s.status !== "pending" && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {noteOpen[r.customerId] || s.notes ? (
                    <Input
                      className="h-9 max-w-xs flex-1"
                      maxLength={500}
                      placeholder={t("deliveries.notesPlaceholder")}
                      aria-label={t("common.notes")}
                      disabled={r.locked}
                      value={s.notes}
                      onChange={(e) => patch(r.customerId, { notes: e.target.value })}
                    />
                  ) : (
                    <Button type="button" variant="ghost" size="sm" disabled={r.locked} onClick={() => setNoteOpen((n) => ({ ...n, [r.customerId]: true }))}>
                      <StickyNote /> {t("deliveries.removeNote")}
                    </Button>
                  )}
                  {s.status === "delivered" && (
                    <p className="num ml-auto text-sm">
                      <span className="text-muted-foreground">{t("deliveries.amount")}: </span>
                      <span className="font-semibold">{formatINR(rowAmount)}</span>
                    </p>
                  )}
                </div>
              )}
              {problem === "price" && <p role="alert" className="text-xs text-destructive">{t("errors.priceMissing")}</p>}
              {problem === "qty" && <p role="alert" className="text-xs text-destructive">{t("errors.quantityRequired")}</p>}
            </Card>
          );
        })}
      </div>

      <div className="sticky bottom-[4.5rem] z-10 rounded-xl border bg-card p-3 shadow-lg md:bottom-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="num space-y-0.5 text-xs text-muted-foreground sm:text-sm">
            <p>
              {t("deliveries.deliveredCount")}: <b className="text-foreground">{totals.delivered}</b> · {t("deliveries.skippedCount")}: <b className="text-foreground">{totals.skipped}</b> · {t("deliveries.pendingCount")}: <b className="text-foreground">{totals.pending}</b>
            </p>
            <p>
              {t("common.cow")} {formatLitres(totals.cow.toString())} · {t("common.buffalo")} {formatLitres(totals.buffalo.toString())} · <b className="text-foreground">{formatINR(sumMoney(totals.amounts))}</b>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!online && <span className="flex items-center gap-1 text-xs text-warning"><WifiOff className="size-3.5" /> {t("deliveries.offlineSave")}</span>}
            {dirty.length > 0 && online && <span className="text-xs text-muted-foreground">{t("deliveries.unsaved")}: {dirty.length}</span>}
            <Button type="button" size="lg" disabled={pending || dirty.length === 0 || problems.length > 0 || !online} onClick={save}>
              {pending ? t("common.saving") : t("deliveries.saveAll")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
