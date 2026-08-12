import { HelpCircle } from "lucide-react";
import type { ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Tooltip de explicação usado ao lado de labels de formulário e resultados. */
export function ExplainTooltip({ children, label = "Explicação" }: { children: ReactNode; label?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label={label}
        className="text-muted-foreground transition-colors hover:text-foreground"
      >
        <HelpCircle className="size-4" />
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs leading-relaxed">{children}</TooltipContent>
    </Tooltip>
  );
}
