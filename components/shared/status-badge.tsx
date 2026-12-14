import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  draft: "bg-secondary text-secondary-foreground",
  issued: "bg-accent text-accent-foreground",
  void: "bg-destructive/10 text-destructive",
  delivered: "bg-accent text-accent-foreground",
  skipped: "bg-secondary text-secondary-foreground",
  pending: "bg-muted text-muted-foreground",
  active: "bg-accent text-accent-foreground",
  inactive: "bg-muted text-muted-foreground",
  default: "bg-accent text-accent-foreground",
  custom: "bg-[#f6ecc9] text-[#6b4e00]",
};

export function StatusBadge({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <Badge variant="secondary" className={cn("rounded-md font-medium", TONES[tone] ?? TONES.pending)}>
      {children}
    </Badge>
  );
}
