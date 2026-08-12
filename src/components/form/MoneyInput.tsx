import type { ReactNode } from "react";

import { FieldWrapper } from "@/components/form/FieldWrapper";
import { Input } from "@/components/ui/input";
import { maskCurrencyInput, parseCurrencyInput } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Input monetário no formato brasileiro: R$ 1.234,56 */
export function MoneyInput({
  id,
  label,
  value,
  onChange,
  hint,
  explanation,
  error,
  placeholder = "0,00",
  disabled,
  className,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
  explanation?: ReactNode;
  error?: string;
  placeholder?: string;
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
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
          R$
        </span>
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={value ? maskCurrencyInput(value) : ""}
          onChange={(event) => onChange(parseCurrencyInput(event.target.value))}
          className={cn("text-numeric pl-9 text-right", error && "border-destructive")}
        />
      </div>
    </FieldWrapper>
  );
}
