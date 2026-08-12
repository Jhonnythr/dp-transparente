import { Calculator, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Botões padrão de calcular / limpar. */
export function FormActions({
  onCalculate,
  onClear,
  calculateLabel = "Calcular",
  clearLabel = "Limpar",
  disabled,
  loading,
}: {
  onCalculate: () => void;
  onClear: () => void;
  calculateLabel?: string;
  clearLabel?: string;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button type="button" onClick={onCalculate} disabled={disabled || loading} className="flex-1 sm:flex-none">
        <Calculator className="size-4" />
        {calculateLabel}
      </Button>
      <Button type="button" variant="outline" onClick={onClear} disabled={loading}>
        <RotateCcw className="size-4" />
        {clearLabel}
      </Button>
    </div>
  );
}
