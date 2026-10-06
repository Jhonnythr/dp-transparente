import { createFileRoute } from "@tanstack/react-router";
import { Settings2 } from "lucide-react";
import { useMemo, useState } from "react";

import {
  DEFAULT_MONTHLY_HOURS,
  allEarnings,
  payrollCalculator,
  type DiscountItem,
  type EarningItem,
  type PayrollInput,
} from "@/calculations/salary";
import type { CalculationResult } from "@/calculations/types";
import { CalculationMemory } from "@/components/common/CalculationMemory";
import { InfoCard } from "@/components/common/InfoCard";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import { ResultCard } from "@/components/common/ResultCard";
import { DiscountsSection, EarningsSection } from "@/components/payroll/RubricSections";
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { SelectField } from "@/components/form/SelectField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  PayrollContextFields,
  competencyLabel,
  competencyToDate,
} from "@/components/payroll/PayrollContextFields";
import { getCalculatorMeta } from "@/config/calculators";
import { formatCurrency } from "@/lib/format";

const title = "Calculadora de folha de pagamento e salário líquido 2026 | CalculaDP";
const description =
  "Calcule salário bruto, INSS progressivo, IRRF 2026 com redução da Lei 15.270/2025, FGTS, salário-família e faltas, com memória de cálculo completa.";

export const Route = createFileRoute("/folha")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PayrollPage,
});

/** Competência padrão (ano + mês) usada para selecionar as tabelas vigentes. */
const DEFAULT_YEAR = 2026;
const DEFAULT_MONTH = "01";

const emptyInput: PayrollInput = {
  baseSalary: 0,
  dependents: 0,
  familyDependents: 0,
  monthlyHours: DEFAULT_MONTHLY_HOURS,
  regime: "clt",
  earnings: [],
  discounts: [],
  referenceDate: competencyToDate(DEFAULT_YEAR, DEFAULT_MONTH),
};


const ADVANCED_WARNING =
  "Alterar manualmente a incidência pode modificar o resultado do cálculo. Utilize esta opção somente quando tiver conhecimento da natureza da rubrica ou quando houver regra específica aplicável ao caso.";

function PayrollPage() {
  const meta = getCalculatorMeta("folha")!;
  const [input, setInput] = useState<PayrollInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [customHours, setCustomHours] = useState(false);
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [month, setMonth] = useState<string>(DEFAULT_MONTH);
  const referenceDate = competencyToDate(year, month);

  const grossPreview = useMemo(
    () => allEarnings(input).reduce((total, item) => total + (item.amount || 0), 0),
    [input],
  );

  const update = <Key extends keyof PayrollInput>(key: Key, value: PayrollInput[Key]) =>
    setInput((current) => ({ ...current, [key]: value }));

  const updateEarning = (id: string, patch: Partial<EarningItem>) =>
    setInput((current) => ({
      ...current,
      earnings: current.earnings.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));

  const updateDiscount = (id: string, patch: Partial<DiscountItem>) =>
    setInput((current) => ({
      ...current,
      discounts: current.discounts.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));

  return (
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              {input.regime === "pro-labore" ? "Dados do sócio" : "Dados do funcionário"}
            </h2>

            <div className="flex items-center gap-4">
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                Competência: {competencyLabel(year, month)}
              </span>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Settings2 className="size-4" />
                Modo avançado
                <Switch checked={advanced} onCheckedChange={setAdvanced} />
              </label>
            </div>
          </div>

          {advanced ? (
            <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
              {ADVANCED_WARNING}
            </p>
          ) : null}

          <PayrollContextFields
            idPrefix="folha"
            year={year}
            month={month}
            regime={input.regime ?? "clt"}
            onYearChange={setYear}
            onMonthChange={setMonth}
            onRegimeChange={(regime) => update("regime", regime)}
          />



          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput
              id="salario-base"
              label={input.regime === "pro-labore" ? "Pró-labore bruto" : "Salário base"}
              value={input.baseSalary}
              onChange={(value) => update("baseSalary", value)}
              explanation="Salário contratual mensal, com incidência de INSS, IRRF e FGTS."
              {...(result && !result.ok && result.fieldErrors?.["baseSalary"]
                ? { error: result.fieldErrors["baseSalary"] }
                : {})}
            />
            <NumberField
              id="dependentes"
              label="Dependentes para IRRF"
              value={input.dependents}
              onChange={(value) => update("dependents", value)}
              explanation="Cada dependente gera dedução mensal na base do IRRF."
            />
            <SelectField
              id="jornada"
              label="Jornada mensal"
              value={customHours ? "outro" : String(input.monthlyHours ?? DEFAULT_MONTHLY_HOURS)}
              onChange={(value) => {
                if (value === "outro") {
                  setCustomHours(true);
                  return;
                }
                setCustomHours(false);
                update("monthlyHours", Number(value));
              }}
              options={[
                { value: "220", label: "220 horas" },
                { value: "200", label: "200 horas" },
                { value: "180", label: "180 horas" },
                { value: "outro", label: "Outro" },
              ]}
              explanation="Usada no valor da hora. Faltas em dias usam o divisor de dias do salário mensal."
            />
            {customHours ? (
              <NumberField
                id="jornada-outro"
                label="Jornada mensal (horas)"
                value={input.monthlyHours ?? DEFAULT_MONTHLY_HOURS}
                onChange={(value) => update("monthlyHours", value)}
                suffix="h"
              />
            ) : null}
          </div>

          {/* Salário-família — apenas para empregado CLT. */}
          {input.regime === "pro-labore" ? null : (
            <section className="space-y-3 rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold">Salário-família</h3>
              <NumberField
                id="dependentes-salario-familia"
                label="Dependentes para salário-família"
                value={input.familyDependents ?? 0}
                onChange={(value) => update("familyDependents", value)}
                explanation="Quantidade independente dos dependentes de IRRF. O valor da cota e o limite de remuneração vêm da tabela legal da competência."
              />
            </section>
          )}


          <EarningsSection
            items={input.earnings}
            referenceDate={referenceDate}
            baseSalary={input.baseSalary}
            monthlyHours={input.monthlyHours ?? DEFAULT_MONTHLY_HOURS}
            advanced={advanced}
            onAdd={(item) =>
              setInput((current) => ({ ...current, earnings: [...current.earnings, item] }))
            }
            onUpdate={updateEarning}
            onRemove={(id) =>
              setInput((current) => ({
                ...current,
                earnings: current.earnings.filter((each) => each.id !== id),
              }))
            }
          />

          <DiscountsSection
            items={input.discounts}
            referenceDate={referenceDate}
            advanced={advanced}
            onAdd={(item) =>
              setInput((current) => ({ ...current, discounts: [...current.discounts, item] }))
            }
            onUpdate={updateDiscount}
            onRemove={(id) =>
              setInput((current) => ({
                ...current,
                discounts: current.discounts.filter((each) => each.id !== id),
              }))
            }
          />

          <p className="text-numeric text-sm text-muted-foreground">
            Total de rendimentos informados:{" "}
            <span className="font-semibold text-foreground">{formatCurrency(grossPreview)}</span>
          </p>

          <FormActions
            onCalculate={() => setResult(payrollCalculator.calculate({ ...input, referenceDate }, referenceDate))}
            onClear={() => {
              setInput({ ...emptyInput, regime: input.regime ?? "clt", referenceDate });
              setResult(null);
            }}
          />
        </div>
      }
      aside={
        <InfoCard title="Como este cálculo é feito">
          {input.regime === "pro-labore"
            ? `As tabelas legais são as vigentes em ${competencyLabel(year, month)}. O INSS do sócio é de 11% sobre a base limitada ao teto previdenciário da competência (com piso no salário de contribuição mínimo) e o IRRF usa a mesma tabela mensal da competência. Não há FGTS de empregado nem salário-família.`
            : `As incidências de cada rubrica vêm da biblioteca do CalculaDP, com classificação baseada na documentação oficial do eSocial. As tabelas de INSS, IRRF, FGTS e salário-família são as vigentes em ${competencyLabel(year, month)}.`}
        </InfoCard>
      }

      result={
        result && result.ok ? (
          <ResultCard
            title="Resumo da folha"
            values={result.values}
            {...(result.warnings?.length ? { footnote: result.warnings.join(" ") } : {})}
          />
        ) : (
          <PendingCalculation
            {...(result && !result.ok ? { message: result.message } : {})}
            detail="Informe o salário base e clique em Calcular para ver o resumo da folha e a memória de cálculo."
          />
        )
      }
      memory={
        result && result.ok ? (
          <CalculationMemory steps={result.steps} appliedRules={result.appliedRules} />
        ) : undefined
      }
    />
  );
}
