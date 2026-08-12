import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { payrollCalculator, type PayrollInput } from "@/calculations/salary";
import type { CalculationResult } from "@/calculations/types";
import { InfoCard } from "@/components/common/InfoCard";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import { ResultCard } from "@/components/common/ResultCard";
import { CheckboxField } from "@/components/form/CheckboxField";
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Calculadora de folha de pagamento e salário líquido | CalculaDP";
const description =
  "Calcule salário bruto, descontos de INSS e IRRF e o salário líquido do funcionário, com memória de cálculo detalhada.";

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

const emptyInput: PayrollInput = {
  grossSalary: 0,
  dependents: 0,
  otherEarnings: 0,
  otherDeductions: 0,
  transportVoucherDiscount: false,
};

function PayrollPage() {
  const meta = getCalculatorMeta("folha")!;
  const [input, setInput] = useState<PayrollInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);

  const update = <Key extends keyof PayrollInput>(key: Key, value: PayrollInput[Key]) =>
    setInput((current) => ({ ...current, [key]: value }));

  return (
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-5 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <h2 className="text-base font-semibold">Dados do funcionário</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput
              id="salario-bruto"
              label="Salário bruto mensal"
              value={input.grossSalary}
              onChange={(value) => update("grossSalary", value)}
              explanation="Salário contratual mensal, antes de descontos."
            />
            <NumberField
              id="dependentes"
              label="Dependentes"
              value={input.dependents}
              onChange={(value) => update("dependents", value)}
              explanation="Quantidade de dependentes para fins de IRRF."
            />
            <MoneyInput
              id="outros-proventos"
              label="Outros proventos"
              value={input.otherEarnings}
              onChange={(value) => update("otherEarnings", value)}
              hint="Horas extras, adicionais, comissões."
            />
            <MoneyInput
              id="outros-descontos"
              label="Outros descontos"
              value={input.otherDeductions}
              onChange={(value) => update("otherDeductions", value)}
              hint="Adiantamentos, plano de saúde, faltas."
            />
          </div>

          <CheckboxField
            id="vale-transporte"
            label="Descontar vale-transporte"
            checked={input.transportVoucherDiscount}
            onChange={(checked) => update("transportVoucherDiscount", checked)}
            hint="O percentual legal será aplicado quando a fórmula for implementada."
          />

          <FormActions
            onCalculate={() => setResult(payrollCalculator.calculate(input))}
            onClear={() => {
              setInput(emptyInput);
              setResult(null);
            }}
          />
        </div>
      }
      aside={
        <InfoCard title="Como este cálculo funcionará">
          A interface envia apenas os dados de entrada ao motor de cálculo. O motor busca a tabela
          legal vigente, executa a fórmula e devolve os valores junto com a memória de cálculo.
        </InfoCard>
      }
      result={
        result && result.ok ? (
          <ResultCard title="Resultado" values={result.values} />
        ) : (
          <PendingCalculation
            {...(result && !result.ok ? { message: result.message } : {})}
            detail="A fórmula da folha de pagamento (INSS, IRRF e demais descontos) será implementada na próxima etapa. Nenhum valor é exibido até lá."
          />
        )
      }
    />
  );
}
