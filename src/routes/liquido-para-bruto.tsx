import { createFileRoute } from "@tanstack/react-router";
import { Settings2 } from "lucide-react";
import { useState } from "react";

import {
  DEFAULT_MONTHLY_HOURS,
  netToGrossCalculator,
  type DiscountItem,
  type EarningItem,
  type NetToGrossInput,
} from "@/calculations/salary";
import type { CalculationResult } from "@/calculations/types";
import { CalculationMemory } from "@/components/common/CalculationMemory";
import { InfoCard } from "@/components/common/InfoCard";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import { ResultCard } from "@/components/common/ResultCard";
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { SelectField } from "@/components/form/SelectField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { DiscountsSection, EarningsSection } from "@/components/payroll/RubricSections";
import { Switch } from "@/components/ui/switch";
import {
  PayrollContextFields,
  competencyLabel,
  competencyToDate,
} from "@/components/payroll/PayrollContextFields";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Salário líquido para bruto: cálculo reverso 2026 | CalculaDP";
const description =
  "Descubra qual salário bruto é necessário para atingir um determinado salário líquido, com INSS, IRRF 2026, FGTS, salário-família e rubricas.";

export const Route = createFileRoute("/liquido-para-bruto")({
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
  component: NetToGrossPage,
});

/** Competência padrão (ano + mês), igual à da folha. */
const DEFAULT_YEAR = 2026;
const DEFAULT_MONTH = "01";

const emptyInput: NetToGrossInput = {
  netSalary: 0,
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

function NetToGrossPage() {
  const meta = getCalculatorMeta("liquido-para-bruto")!;
  const [input, setInput] = useState<NetToGrossInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [customHours, setCustomHours] = useState(false);
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [month, setMonth] = useState<string>(DEFAULT_MONTH);
  const referenceDate = competencyToDate(year, month);

  const update = <Key extends keyof NetToGrossInput>(key: Key, value: NetToGrossInput[Key]) =>
    setInput((current) => ({ ...current, [key]: value }));

  return (
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Salário líquido desejado</h2>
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
            idPrefix="reverso"
            year={year}
            month={month}
            regime={input.regime ?? "clt"}
            onYearChange={setYear}
            onMonthChange={setMonth}
            onRegimeChange={(regime) => update("regime", regime)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput
              id="salario-liquido"
              label="Salário líquido desejado"
              value={input.netSalary}
              onChange={(value) => update("netSalary", value)}
              explanation="Valor que o funcionário deve receber depois dos descontos legais."
              {...(result && !result.ok && result.fieldErrors?.["netSalary"]
                ? { error: result.fieldErrors["netSalary"] }
                : {})}
            />
            <NumberField
              id="dependentes-reverso"
              label="Dependentes para IRRF"
              value={input.dependents}
              onChange={(value) => update("dependents", value)}
              explanation="Cada dependente gera dedução mensal na base do IRRF."
            />
            <SelectField
              id="jornada-reverso"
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
            />
            {customHours ? (
              <NumberField
                id="jornada-reverso-outro"
                label="Jornada mensal (horas)"
                value={input.monthlyHours ?? DEFAULT_MONTHLY_HOURS}
                onChange={(value) => update("monthlyHours", value)}
                suffix="h"
              />
            ) : null}
          </div>

          {input.regime === "pro-labore" ? null : (
          <section className="space-y-3 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold">Salário-família</h3>
            <NumberField
              id="dependentes-salario-familia-reverso"
              label="Dependentes para salário-família"
              value={input.familyDependents ?? 0}
              onChange={(value) => update("familyDependents", value)}
              explanation="Quantidade independente dos dependentes de IRRF. A cota e o limite vêm da tabela legal da competência."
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
            onUpdate={(id, patch) =>
              setInput((current) => ({
                ...current,
                earnings: current.earnings.map((each) =>
                  each.id === id ? ({ ...each, ...patch } as EarningItem) : each,
                ),
              }))
            }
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
            onUpdate={(id, patch) =>
              setInput((current) => ({
                ...current,
                discounts: current.discounts.map((each) =>
                  each.id === id ? ({ ...each, ...patch } as DiscountItem) : each,
                ),
              }))
            }
            onRemove={(id) =>
              setInput((current) => ({
                ...current,
                discounts: current.discounts.filter((each) => each.id !== id),
              }))
            }
          />

          <FormActions
            onCalculate={() => setResult(netToGrossCalculator.calculate({ ...input, referenceDate }, referenceDate))}
            onClear={() => {
              setInput({ ...emptyInput, regime: input.regime ?? "clt", referenceDate });
              setResult(null);
            }}
            calculateLabel={
              input.regime === "pro-labore" ? "Calcular pró-labore bruto" : "Calcular salário bruto"
            }
          />
        </div>
      }
      aside={
        <InfoCard title="Como o cálculo reverso é feito">
          O CalculaDP não inverte as fórmulas: ele testa salários brutos no mesmo motor da
          calculadora de folha (INSS progressivo, IRRF 2026, FGTS, salário-família, rubricas e
          faltas) usando busca binária em centavos, até encontrar o bruto que produz o líquido
          desejado.
        </InfoCard>
      }
      result={
        result && result.ok ? (
          <ResultCard
            title="Resultado do cálculo reverso"
            values={result.values}
            {...(result.warnings?.length ? { footnote: result.warnings.join(" ") } : {})}
          />
        ) : (
          <PendingCalculation
            {...(result && !result.ok ? { message: result.message } : {})}
            detail="Informe o líquido desejado e clique em Calcular salário bruto."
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
