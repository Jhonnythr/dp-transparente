import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import type { DiscountItem } from "@/calculations/salary";
import {
  avosFromAdmission,
  thirteenthCalculator,
  type ThirteenthInput,
  type ThirteenthPaymentMode,
} from "@/calculations/thirteenth";
import type { CalculationResult } from "@/calculations/types";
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
import { AVAILABLE_YEARS } from "@/components/payroll/PayrollContextFields";
import { DiscountsSection } from "@/components/payroll/RubricSections";
import { Input } from "@/components/ui/input";
import { getCalculatorMeta } from "@/config/calculators";
import { formatCurrency } from "@/lib/format";

const title = "Calculadora de 13º salário (décimo terceiro) | CalculaDP";
const description =
  "Calcule o 13º integral ou proporcional, 1ª e 2ª parcelas, INSS, IRRF, FGTS e o total líquido recebido, com tabelas de 2024, 2025 e 2026.";

export const Route = createFileRoute("/decimo-terceiro")({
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
  component: ThirteenthPage,
});

type Kind = "integral" | "proporcional";

function ThirteenthPage() {
  const [year, setYear] = useState(2026);
  const [kind, setKind] = useState<Kind>("integral");
  const [salary, setSalary] = useState(0);
  const [admission, setAdmission] = useState("");
  const [months, setMonths] = useState(12);
  const [hasAverages, setHasAverages] = useState(false);
  const [averages, setAverages] = useState(0);
  const [dependents, setDependents] = useState(0);
  const [mode, setMode] = useState<ThirteenthPaymentMode>("two-installments");
  const [discounts, setDiscounts] = useState<DiscountItem[]>([]);
  const [result, setResult] = useState<CalculationResult | null>(null);
  const referenceDate = `${year}-12-01`;

  const autoAvos = admission ? avosFromAdmission(admission, year) : null;
  const applyAdmission = (value: string) => {
    setAdmission(value);
    if (value) {
      const avos = avosFromAdmission(value, year);
      setMonths(avos);
      setKind(avos === 12 ? "integral" : "proporcional");
    }
  };

  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const errorOf = (key: string) => (errors[key] ? { error: errors[key]! } : {});

  const calculate = () => {
    const input: ThirteenthInput = {
      grossSalary: salary,
      averages: hasAverages ? averages : 0,
      months: kind === "integral" && !admission ? 12 : months,
      dependents,
      paymentMode: mode,
      discounts,
      referenceDate,
    };
    setResult(thirteenthCalculator.calculate(input, referenceDate));
  };

  const pick = (prefix: string) =>
    result && result.ok ? result.values.filter((v) => v.key.startsWith(prefix)) : [];
  const netTotal = result && result.ok ? result.values.find((v) => v.key === "net.total") : undefined;

  return (
    <CalculatorLayout
      calculator={getCalculatorMeta("decimo-terceiro")!}
      form={
        <div className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <h2 className="text-base font-semibold">Dados do 13º salário</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id="dt-ano"
              label="Ano"
              value={String(year)}
              onChange={(value) => {
                const y = Number(value);
                setYear(y);
                if (admission) setMonths(avosFromAdmission(admission, y));
              }}
              options={AVAILABLE_YEARS.map((each) => ({ value: String(each), label: String(each) }))}
              explanation="O INSS e o IRRF do 13º usam as tabelas vigentes em dezembro do ano escolhido."
            />
            <SelectField
              id="dt-tipo"
              label="Tipo de 13º"
              value={kind}
              onChange={(value) => {
                setKind(value as Kind);
                if (value === "integral" && !admission) setMonths(12);
              }}
              options={[
                { value: "integral", label: "13º integral" },
                { value: "proporcional", label: "13º proporcional" },
              ]}
            />
            <MoneyInput
              id="dt-salario"
              label="Remuneração base do 13º"
              value={salary}
              onChange={setSalary}
              hint="Remuneração bruta (não use o salário líquido)."
              {...errorOf("grossSalary")}
            />
            <FieldWrapper
              id="dt-admissao"
              label="Data de admissão"
              hint="Opcional. Calcula os avos do ano automaticamente (15+ dias no mês = 1 avo)."
            >
              <Input
                id="dt-admissao"
                type="date"
                value={admission}
                onChange={(event) => applyAdmission(event.target.value)}
              />
            </FieldWrapper>
            {kind === "proporcional" || admission ? (
              <NumberField
                id="dt-avos"
                label="Quantidade de avos"
                value={months}
                onChange={setMonths}
                min={1}
                max={12}
                suffix="/12"
                {...(autoAvos !== null
                  ? { hint: `Avos calculados automaticamente: ${autoAvos}/12. Você pode editar.` }
                  : {})}
                {...errorOf("months")}
              />
            ) : null}
            <NumberField
              id="dt-dependentes"
              label="Dependentes para IRRF"
              value={dependents}
              onChange={setDependents}
            />
            <SelectField
              id="dt-forma"
              label="Forma de pagamento"
              value={mode}
              onChange={(value) => setMode(value as ThirteenthPaymentMode)}
              options={[
                { value: "two-installments", label: "1ª + 2ª parcelas" },
                { value: "full-advance", label: "Adiantamento integral" },
              ]}
              explanation="No adiantamento integral, INSS e IRRF continuam sendo apurados sobre o total em dezembro."
            />
          </div>

          <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
            A quantidade de avos pode variar em situações de afastamento ou outras ocorrências
            trabalhistas específicas. Para esses casos, ajuste os avos manualmente.
          </p>

          <section className="space-y-3 rounded-lg border border-border p-4">
            <CheckboxField
              id="dt-tem-media"
              label="Possui médias ou remuneração variável?"
              checked={hasAverages}
              onChange={setHasAverages}
              hint="Horas extras habituais, adicional noturno, comissões... informe a média manualmente."
            />
            {hasAverages ? (
              <>
                <MoneyInput
                  id="dt-media"
                  label="Valor médio considerado no 13º"
                  value={averages}
                  onChange={setAverages}
                  {...errorOf("averages")}
                />
                <p className="text-xs text-muted-foreground">
                  Remuneração fixa {formatCurrency(salary)} + média {formatCurrency(averages)} = base
                  do 13º {formatCurrency(salary + averages)}
                </p>
              </>
            ) : null}
          </section>

          <DiscountsSection
            items={discounts}
            referenceDate={referenceDate}
            advanced={false}
            onAdd={(item) => setDiscounts((current) => [...current, item])}
            onUpdate={(id, patch) =>
              setDiscounts((current) => current.map((i) => (i.id === id ? { ...i, ...patch } : i)))
            }
            onRemove={(id) => setDiscounts((current) => current.filter((i) => i.id !== id))}
          />

          <FormActions
            calculateLabel="Calcular 13º"
            onCalculate={calculate}
            onClear={() => {
              setSalary(0);
              setAdmission("");
              setMonths(12);
              setKind("integral");
              setHasAverages(false);
              setAverages(0);
              setDependents(0);
              setDiscounts([]);
              setMode("two-installments");
              setResult(null);
            }}
          />
        </div>
      }
      aside={
        <InfoCard title="Como este cálculo é feito">
          13º = base × avos ÷ 12. A 1ª parcela é um adiantamento de 50%, sem INSS/IRRF, paga até
          30/11. INSS e IRRF são calculados sobre o total do 13º, separados do salário mensal, e
          descontados na 2ª parcela (até 20/12). O FGTS é da empresa e incide em cada parcela.
        </InfoCard>
      }
      result={
        result && result.ok ? (
          <div className="space-y-4">
            <ResultCard title="13º total" values={pick("total.")} />
            <ResultCard title="1ª parcela" values={pick("first.")} />
            <ResultCard title="2ª parcela" values={pick("second.")} />
            {netTotal ? (
              <div className="rounded-xl border border-primary/30 bg-primary/10 p-5 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Total líquido recebido de 13º
                </p>
                <p className="text-numeric mt-1 text-3xl font-bold text-primary">
                  {formatCurrency(netTotal.value)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Líquido da 1ª parcela + líquido da 2ª parcela
                </p>
              </div>
            ) : null}
            <ResultCard
              title="FGTS (encargo da empresa)"
              values={pick("fgts.")}
              {...(result.warnings?.length ? { footnote: result.warnings.join(" ") } : {})}
            />
          </div>
        ) : (
          <PendingCalculation
            {...(result && !result.ok ? { message: result.message } : {})}
            detail="Informe a remuneração e clique em Calcular para ver as parcelas e o líquido."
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
