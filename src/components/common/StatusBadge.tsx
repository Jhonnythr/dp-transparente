import type { CalculationStatus } from "@/calculations/types";
import { cn } from "@/lib/utils";

const labels: Record<CalculationStatus, string> = {
  available: "Disponível",
  "in-development": "Em desenvolvimento",
  "coming-soon": "Em breve",
};

const styles: Record<CalculationStatus, string> = {
  available: "bg-success/12 text-success border-success/25",
  "in-development": "bg-accent/12 text-accent-foreground border-accent/30",
  "coming-soon": "bg-warning/15 text-warning-foreground border-warning/35",
};

export function StatusBadge({
  status,
  className,
}: {
  status: CalculationStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        styles[status],
        className,
      )}
    >
      {labels[status]}
    </span>
  );
}
