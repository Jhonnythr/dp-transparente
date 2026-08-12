import type { ReactNode } from "react";

import { ExplainTooltip } from "@/components/common/ExplainTooltip";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function FieldWrapper({
  id,
  label,
  hint,
  explanation,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string | undefined;
  explanation?: ReactNode | undefined;
  error?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center gap-1.5">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        {explanation ? <ExplainTooltip>{explanation}</ExplainTooltip> : null}
      </div>
      {children}
      {hint && !error ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
