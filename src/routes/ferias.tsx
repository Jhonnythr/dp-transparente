import { createFileRoute } from "@tanstack/react-router";
import { Settings2 } from "lucide-react";
import { useState } from "react";

import type { DiscountItem } from "@/calculations/salary";
import type { CalculationResult } from "@/calculations/types";
import { maxSoldDays, vacationCalculator, type VacationInput } from "@/calculations/vacation";
import { CalculationMemory } from "@/components/common/CalculationMemory";
import { InfoCard } from "@/components/common/InfoCard";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import { ResultCard } from "@/components/common/ResultCard";
import { CheckboxField } from "@/components/form/CheckboxField";
import { FieldWrapper } from "@/components/form/FieldWrapper";
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { SelectField } from "@/components/form/SelectField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import {
  AVAILABLE_YEARS,
  MONTHS,
  competencyLabel,
  competencyToDate,
} from "@/components/payroll/PayrollContextFields";
import { DiscountsSection } from "@/components/payroll/RubricSections";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Calculadora de férias 2026: 1/3, abono e férias líquidas | CalculaDP";
const description =
  "Calcule férias, 1/3 constitucional, abono pecuniário, INSS e IRRF por competência (2024, 2025 e 2026) e veja quanto receberá líquido, com memória de cálculo.";

export const Route = createFileRoute("/ferias")({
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
  component: VacationPage,
});

const DEFAULT_YEAR = 2026;
const DEFAULT_MONTH = "01";

const emptyInput: VacationInput = {
  baseSalary: 0,
  averages: 0,
  vacationDays: 30,
  sellVacation: false,
  soldDays: 10,
  proportional: false,
  months: 12,
  dependents: 0,
  discounts: [],
  referenceDate: competencyToDate(DEFAULT_YEAR, DEFAULT_MONTH),
};

const ADVANCED_WARNING =
  "Alterar manualmente a incidência pode modificar o resultado do cálculo. Utilize esta opção somente quando tiver conhecimento da natureza da rubrica.";

function VacationPage() {
  const meta = getCalculatorMeta("ferias")!;
  const [input, setInput] = useState<VacationInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [hasAverages, setHasAverages] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [month, setMonth] = useState<string>(DEFAULT_MONTH);
  const referenceDate = competencyToDate(year, month);

  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const errorOf = (key: string) => (errors[key] ? { error: errors[key]! } : {});

  const update = <Key extends keyof VacationInput>(key: Key, value: VacationInput[Key]) =>
    setInput((current) => ({ ...current, [key]: value }));

  const updateDiscount = (id: string, patch: Partial<DiscountItem>) =>
    setInput((current) => ({
      ...current,
      discounts: (current.discounts ?? []).map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));

  return (
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Dados das férias</h2>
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

          <section className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
            <SelectField
              id="ferias-ano"
              label="Ano da competência"
              value={String(year)}
              onChange={(value) => setYear(Number(value))}
              options={AVAILABLE_YEARS.map((each) => ({
                value: String(each),
                label: String(each),
              }))}
              explanation="As tabelas de INSS e IRRF aplicadas são as vigentes na competência do pagamento."
            />
            <SelectField
              id="ferias-mes"
              label="Mês da competência"
              value={month}
              onChange={setMonth}
              options={MONTHS.map((each) => ({ ...each }))}
              explanation="O mês importa: houve mudanças de tabela do IRRF em fevereiro/2024 e em maio/2025."
            />
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput
              id="salario-base"
              label="Salário base"
              value={input.baseSalary}
              onChange={(value) => update("baseSalary", value)}
              explanation="Salário contratual mensal que serve de base para as férias."
              {...errorOf("baseSalary")}
            />
            <NumberField
              id="dias-ferias"
              label="Dias de férias"
              value={input.vacationDays}
              onChange={(value) => update("vacationDays", value)}
              min={1}
              max={30}
              suffix="dias"
              disabled={input.proportional === true}
              explanation="Dias de férias que serão gozados. Padrão de 30 dias."
              {...errorOf("vacationDays")}
            />
            <NumberField
              id="dependentes"
              label="Dependentes para IRRF"
              value={input.dependents}
              onChange={(value) => update("dependents", value)}
              explanation="Cada dependente gera dedução na base do IRRF conforme a competência."
            />
            <FieldWrapper
              id="inicio-ferias"
              label="Data de início das férias"
              hint="Opcional. Usada para validar feriado, folga e prazo de pagamento."
              {...errorOf("startDate")}
            >
              <Input
                id="inicio-ferias"
                type="date"
                value={input.startDate ?? ""}
                onChange={(event) => update("startDate", event.target.value || undefined)}
              />
            </FieldWrapper>
          </div>

          <section className="space-y-3 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold">Abono pecuniário</h3>
            <CheckboxField
              id="vender-ferias"
              label="Vender 1/3 das férias (abono pecuniário)"
              checked={input.sellVacation === true}
              onChange={(checked) => update("sellVacation", checked)}
              hint={`Limite legal de ${maxSoldDays()} dias para o período de 30 dias (art. 143 da CLT).`}
            />
            {input.sellVacation ? (
              <NumberField
                id="dias-vendidos"
                label="Dias vendidos"
                value={input.soldDays ?? 0}
                onChange={(value) => update("soldDays", value)}
                min={1}
                max={maxSoldDays()}
                suffix="dias"
                {...errorOf("soldDays")}
              />
            ) : null}
          </section>

          <section className="space-y-3 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold">Médias/adicionais que compõem as férias</h3>
            <CheckboxField
              id="tem-medias"
              label="Possui médias/adicionais"
              checked={hasAverages}
              onChange={(checked) => {
                setHasAverages(checked);
                if (!checked) update("averages", 0);
              }}
              hint="Horas extras, adicional noturno, comissões... Nesta versão o valor médio é informado manualmente."
            />
            {hasAverages ? (
              <MoneyInput
                id="media-mensal"
                label="Valor médio mensal"
                value={input.averages ?? 0}
                onChange={(value) => update("averages", value)}
              />
            ) : null}
          </section>

          <section className="space-y-3 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold">Férias proporcionais</h3>
            <CheckboxField
              id="ferias-proporcionais"
              label="Calcular férias proporcionais (avos)"
              checked={input.proportional === true}
              onChange={(checked) => update("proportional", checked)}
              hint="Base de férias × avos ÷ 12. A calculadora de rescisão será implementada em módulo próprio."
            />
            {input.proportional ? (
              <NumberField
                id="avos"
                label="Quantidade de avos"
                value={input.months ?? 12}
                onChange={(value) => update("months", value)}
                min={1}
                max={12}
                suffix="/12"
                {...errorOf("months")}
              />
            ) : null}
          </section>

          <DiscountsSection
            items={input.discounts ?? []}
            referenceDate={referenceDate}
            advanced={advanced}
            onAdd={(item) =>
              setInput((current) => ({
                ...current,
                discounts: [...(current.discounts ?? []), item],
              }))
            }
            onUpdate={updateDiscount}
            onRemove={(id) =>
              setInput((current) => ({
                ...current,
                discounts: (current.discounts ?? []).filter((each) => each.id !== id),
              }))
            }
          />

          <FormActions
            calculateLabel="Calcular férias"
            onCalculate={() =>
              setResult(vacationCalculator.calculate({ ...input, referenceDate }, referenceDate))
            }
            onClear={() => {
              setInput({ ...emptyInput, referenceDate });
              setHasAverages(false);
              setResult(null);
            }}
          />
        </div>
      }
      aside={
        <InfoCard title="Como este cálculo é feito">
          {`As tabelas de INSS e IRRF são as vigentes em ${competencyLabel(year, month)}. As férias e o 1/3 constitucional são tributados no mês do pagamento, separadamente dos demais rendimentos. O abono pecuniário e o respectivo 1/3 têm natureza indenizatória: não sofrem INSS/FGTS e são isentos de IRRF, conforme a classificação de rubricas do eSocial.`}
        </InfoCard>
      }
      result={
        result && result.ok ? (
          <div className="space-y-4">
            {["mes1", "mes2"].map((prefix) => {
              const items = result.values.filter((v) => v.key.startsWith(`${prefix}.`));
              const heading = items.find((v) => v.key === `${prefix}.titulo`);
              if (!heading) return null;
              return (
                <ResultCard
                  key={prefix}
                  title={`${heading.label} — ${heading.value} dia(s)`}
                  values={items.filter((v) => v.key !== `${prefix}.titulo`)}
                />
              );
            })}
            <ResultCard
              title="Resumo das férias (total)"
              values={result.values.filter((v) => !/^mes\d\./.test(v.key))}
              {...(result.warnings?.length ? { footnote: result.warnings.join(" ") } : {})}
            />
          </div>
        ) : (
          <PendingCalculation
            {...(result && !result.ok ? { message: result.message } : {})}
            detail="Informe o salário e os dias de férias e clique em Calcular para ver o bruto, os descontos e as férias líquidas."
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
