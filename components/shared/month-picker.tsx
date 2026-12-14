"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { usePathname } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import { shiftMonth } from "@/lib/calculations/dates";

/** Month navigation that keeps the selection in the URL (?month=YYYY-MM) so pages stay server-rendered. */
export function MonthPicker({ month, param = "month" }: { month: string; param?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  function go(next: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(next)) return;
    const q = new URLSearchParams(sp.toString());
    q.set(param, next);
    router.replace(`${pathname}?${q.toString()}`);
  }

  return (
    <div className="flex items-center gap-1">
      <Button type="button" variant="outline" size="icon" aria-label="Previous month" onClick={() => go(shiftMonth(month, -1))}>
        <ChevronLeft />
      </Button>
      <input
        type="month"
        value={month}
        onChange={(e) => go(e.target.value)}
        className="h-10 rounded-lg border border-input bg-card px-2 text-sm"
        aria-label="Month"
      />
      <Button type="button" variant="outline" size="icon" aria-label="Next month" onClick={() => go(shiftMonth(month, 1))}>
        <ChevronRight />
      </Button>
    </div>
  );
}
