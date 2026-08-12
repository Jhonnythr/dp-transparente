import type { ReactNode } from "react";

import { ExplainTooltip } from "@/components/common/ExplainTooltip";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
}

export function RadioField({
  name,
  label,
  value,
  onChange,
  options,
  explanation,
  disabled,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
  explanation?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <fieldset className="space-y-2">
      <div className="flex items-center gap-1.5">
        <legend className="text-sm font-medium">{label}</legend>
        {explanation ? <ExplainTooltip>{explanation}</ExplainTooltip> : null}
      </div>
      <RadioGroup value={value} onValueChange={onChange} disabled={disabled ?? false} className="gap-2">
        {options.map((option) => (
          <div
            key={option.value}
            className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3"
          >
            <RadioGroupItem id={`${name}-${option.value}`} value={option.value} className="mt-0.5" />
            <div className="space-y-0.5">
              <Label htmlFor={`${name}-${option.value}`} className="text-sm font-medium">
                {option.label}
              </Label>
              {option.description ? (
                <p className="text-xs text-muted-foreground">{option.description}</p>
              ) : null}
            </div>
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
