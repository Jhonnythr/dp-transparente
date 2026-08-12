import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { netToGrossCalculator, type NetToGrossInput } from "@/calculations/salary";
import type { CalculationResult } from "@/calculations/types";
import { InfoCard } from "@/components/common/InfoCard";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import { ResultCard } from "@/components/common/ResultCard";
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Salário líquido para bruto: cálculo reverso | CalculaDP";
const description =
  "Descubra qual salário bruto é necessário para atingir um determinado salário líquido, considerando INSS e IRRF.";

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

const emptyInput: NetToGrossInput = { netSalary: 0, dependents: 0 };

function NetToGrossPage() {
  const meta = getCalculatorMeta("liquido-para-bruto")!;
  const [input, setInput] = useState<NetToGrossInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);

  return (
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-5 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <h2 className="text-base font-semibold">Salário líquido desejado</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput
              id="salario-liquido"
              label="Salário líquido desejado"
              value={input.netSalary}
              onChange={(value) => setInput((current) => ({ ...current, netSalary: value }))}
              explanation="Valor que o funcionário deve receber depois dos descontos legais."
            />
            <NumberField
              id="dependentes-reverso"
              label="Dependentes"
              value={input.dependents}
              onChange={(value) => setInput((current) => ({ ...current, dependents: value }))}
            />
          </div>

          <FormActions
            onCalculate={() => setResult(netToGrossCalculator.calculate(input))}
            onClear={() => {
              setInput(emptyInput);
              setResult(null);
            }}
            calculateLabel="Calcular salário bruto"
          />
        </div>
      }
      aside={
        <InfoCard title="Cálculo reverso">
          O cálculo reverso usará um solver numérico sobre a mesma fórmula da folha, garantindo
          coerência entre as duas calculadoras.
        </InfoCard>
      }
      result={
        result && result.ok ? (
          <ResultCard title="Resultado" values={result.values} />
        ) : (
          <PendingCalculation
            {...(result && !result.ok ? { message: result.message } : {})}
            detail="O cálculo reverso depende da fórmula da folha de pagamento, que será implementada em uma etapa posterior."
          />
        )
      }
    />
  );
}
