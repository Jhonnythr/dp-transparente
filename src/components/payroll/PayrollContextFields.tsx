import type { PayrollRegime } from "@/calculations/salary";
import { SelectField } from "@/components/form/SelectField";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Anos com tabelas legais cadastradas no sistema. */
export const AVAILABLE_YEARS = [2026, 2025, 2024] as const;

export const MONTHS = [
  { value: "01", label: "Janeiro" },
  { value: "02", label: "Fevereiro" },
  { value: "03", label: "Março" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Maio" },
  { value: "06", label: "Junho" },
  { value: "07", label: "Julho" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
] as const;

/** Competência = ano + mês. A data (dia 1) seleciona as tabelas vigentes. */
export function competencyToDate(year: number, month: string): string {
  return `${year}-${month}-01`;
}

export function competencyLabel(year: number, month: string): string {
  const name = MONTHS.find((each) => each.value === month)?.label ?? month;
  return `${name}/${year}`;
}

interface PayrollContextFieldsProps {
  idPrefix: string;
  year: number;
  month: string;
  regime: PayrollRegime;
  onYearChange: (year: number) => void;
  onMonthChange: (month: string) => void;
  onRegimeChange: (regime: PayrollRegime) => void;
}

/**
 * Competência (ano + mês) e tipo de remuneração (CLT ou pró-labore).
 * Nenhum valor legal aparece aqui: a competência apenas seleciona a tabela.
 */
export function PayrollContextFields({
  idPrefix,
  year,
  month,
  regime,
  onYearChange,
  onMonthChange,
  onRegimeChange,
}: PayrollContextFieldsProps) {
  const options: Array<{ value: PayrollRegime; label: string }> = [
    { value: "clt", label: "Funcionário CLT" },
    { value: "pro-labore", label: "Pró-labore" },
  ];

  return (
    <section className="space-y-4 rounded-lg border border-border p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id={`${idPrefix}-ano`}
          label="Ano da competência"
          value={String(year)}
          onChange={(value) => onYearChange(Number(value))}
          options={AVAILABLE_YEARS.map((each) => ({ value: String(each), label: String(each) }))}
          explanation="O sistema aplica automaticamente as tabelas legais vigentes na competência escolhida."
        />
        <SelectField
          id={`${idPrefix}-mes`}
          label="Mês da competência"
          value={month}
          onChange={onMonthChange}
          options={MONTHS.map((each) => ({ ...each }))}
          explanation="O mês importa: houve mudanças de tabela do IRRF em fevereiro/2024 e em maio/2025."
        />
      </div>

      <div className="space-y-2">
        <span className="text-sm font-medium">Tipo de remuneração</span>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={regime === option.value ? "default" : "outline"}
              aria-pressed={regime === option.value}
              className={cn("min-w-36")}
              onClick={() => onRegimeChange(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {regime === "pro-labore"
            ? "Pró-labore: contribuinte individual que presta serviço à empresa — INSS de 11% sobre a base limitada ao teto da competência, sem FGTS de empregado e sem salário-família."
            : "Funcionário CLT: INSS progressivo, IRRF, FGTS (encargo da empresa) e salário-família."}
        </p>
      </div>
    </section>
  );
}
