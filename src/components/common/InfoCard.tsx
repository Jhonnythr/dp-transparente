import { Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function InfoCard({
  title,
  children,
  icon,
  tone = "neutral",
  className,
}: {
  title?: string;
  children: ReactNode;
  icon?: ReactNode;
  tone?: "neutral" | "accent" | "warning";
  className?: string;
}) {
  const tones = {
    neutral: "border-border bg-muted/50",
    accent: "border-accent/30 bg-accent/10",
    warning: "border-warning/35 bg-warning/12",
  } as const;

  return (
    <div className={cn("rounded-xl border p-4 sm:p-5", tones[tone], className)}>
      <div className="flex gap-3">
        <span className="mt-0.5 text-muted-foreground">{icon ?? <Info className="size-5" />}</span>
        <div className="min-w-0 space-y-1">
          {title ? <p className="text-sm font-semibold">{title}</p> : null}
          <div className="text-sm text-muted-foreground [&_a]:underline">{children}</div>
        </div>
      </div>
    </div>
  );
}
