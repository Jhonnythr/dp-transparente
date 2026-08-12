import type { ReactNode } from "react";

import { FieldWrapper } from "@/components/form/FieldWrapper";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Input numérico (dias, dependentes, meses...). */
export function NumberField({
  id,
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  suffix,
  hint,
  explanation,
  error,
  disabled,
  className,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  hint?: string;
  explanation?: ReactNode;
  error?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <FieldWrapper
      id={id}
      label={label}
      hint={hint}
      explanation={explanation}
      error={error}
      className={className}
    >
      <div className="relative">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={Number.isFinite(value) ? value : 0}
          onChange={(event) => onChange(Number(event.target.value))}
          className={cn("text-numeric", suffix && "pr-14", error && "border-destructive")}
        />
        {suffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
            {suffix}
          </span>
        ) : null}
      </div>
    </FieldWrapper>
  );
}
