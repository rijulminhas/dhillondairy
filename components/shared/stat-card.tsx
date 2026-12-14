import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "default" | "warning" | "success";
}) {
  return (
    <Card size="sm" className="shadow-xs">
      <CardContent className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p
          className={cn(
            "num text-xl font-semibold tracking-tight md:text-2xl",
            tone === "warning" && "text-warning",
            tone === "success" && "text-success",
          )}
        >
          {value}
        </p>
        {hint && <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
