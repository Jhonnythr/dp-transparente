import type { CalculationValue } from "@/calculations/types";
import { formatCurrency, formatDecimal, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

function renderValue(value: CalculationValue) {
  if (value.kind === "percent") return formatPercent(value.value);
  if (value.kind === "number") return formatDecimal(value.value);
  return formatCurrency(value.value);
}

/** Card de resultado: mostra uma lista de valores retornados pelo motor de cálculo. */
export function ResultCard({
  title,
  values,
  footnote,
  className,
}: {
  title?: string;
  values: CalculationValue[];
  footnote?: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-card shadow-card", className)}>
      {title ? (
        <div className="border-b border-border px-5 py-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {title}
          </h3>
        </div>
      ) : null}

      <dl className="divide-y divide-border">
        {values.map((value) => (
          <div
            key={value.key}
            className={cn(
              "flex flex-wrap items-baseline justify-between gap-2 px-5 py-3",
              value.emphasis && "bg-primary/5",
            )}
          >
            <dt
              className={cn(
                "text-sm text-muted-foreground",
                value.emphasis && "font-semibold text-foreground",
              )}
            >
              {value.label}
              {value.hint ? (
                <span className="block text-xs text-muted-foreground">{value.hint}</span>
              ) : null}
            </dt>
            <dd
              className={cn(
                "text-numeric text-right text-base font-semibold",
                value.emphasis && "text-lg text-primary",
                value.sign === "negative" && "text-destructive",
                value.sign === "positive" && "text-success",
              )}
            >
              {value.sign === "negative" ? "− " : ""}
              {renderValue(value)}
            </dd>
          </div>
        ))}
      </dl>

      {footnote ? (
        <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">{footnote}</p>
      ) : null}
    </div>
  );
}
