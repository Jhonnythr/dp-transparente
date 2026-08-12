import { ChevronDown, ListTree } from "lucide-react";
import { useState } from "react";

import type { AppliedRuleReference, CalculationStep } from "@/calculations/types";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

function StepList({ steps, depth = 0 }: { steps: CalculationStep[]; depth?: number }) {
  return (
    <ul className={cn("space-y-2", depth > 0 && "mt-2 border-l border-border pl-4")}>
      {steps.map((step, index) => (
        <li key={`${step.label}-${index}`} className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="text-sm font-medium">{step.label}</span>
            <span className="text-numeric text-sm text-muted-foreground">
              {step.expression ? <span className="mr-2">{step.expression}</span> : null}
              {typeof step.value === "number" ? (
                <span className="font-semibold text-foreground">{formatCurrency(step.value)}</span>
              ) : null}
            </span>
          </div>
          {step.note ? <p className="text-xs text-muted-foreground">{step.note}</p> : null}
          {step.children?.length ? <StepList steps={step.children} depth={depth + 1} /> : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * Memória de cálculo: componente expansível que mostrará, passo a passo, como
 * o resultado foi obtido e qual regra/tabela foi aplicada.
 */
export function CalculationMemory({
  steps = [],
  appliedRules = [],
  defaultOpen = false,
  emptyMessage = "A memória de cálculo aparecerá aqui após o cálculo, com cada etapa detalhada.",
}: {
  steps?: CalculationStep[];
  appliedRules?: AppliedRuleReference[];
  defaultOpen?: boolean;
  emptyMessage?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-xl border border-border bg-card shadow-card"
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <ListTree className="size-4 text-muted-foreground" />
          Memória de cálculo
        </span>
        <ChevronDown
          className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="space-y-4 border-t border-border px-5 py-4">
          {steps.length ? (
            <StepList steps={steps} />
          ) : (
            <p className="text-sm text-muted-foreground">{emptyMessage}</p>
          )}

          {appliedRules.length ? (
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Regras aplicadas
              </p>
              <ul className="mt-2 space-y-1">
                {appliedRules.map((rule) => (
                  <li key={rule.ruleId} className="text-xs text-muted-foreground">
                    {rule.name} — vigência {formatDate(rule.effectiveFrom)}
                    {rule.effectiveTo ? ` a ${formatDate(rule.effectiveTo)}` : " (atual)"}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
