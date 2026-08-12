import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import {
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
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { getCalculatorMeta } from "@/config/calculators";
import { formatCurrency } from "@/lib/format";

const title = "Calculadora de folha de pagamento e salário líquido 2026 | CalculaDP";
const description =
  "Calcule salário bruto, INSS progressivo, IRRF 2026 com redução da Lei 15.270/2025, FGTS e salário líquido, com memória de cálculo completa.";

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

/** Competência usada para selecionar as tabelas legais vigentes. */
const REFERENCE_DATE = "2026-01-01";
const REFERENCE_YEAR = 2026;

const emptyInput: PayrollInput = {
  baseSalary: 0,
  dependents: 0,
  earnings: [],
  discounts: [],
  referenceDate: REFERENCE_DATE,
};

function newId() {
  return Math.random().toString(36).slice(2, 9);
}

function PayrollPage() {
  const meta = getCalculatorMeta("folha")!;
  const [input, setInput] = useState<PayrollInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);

  const grossPreview = useMemo(
    () =>
      input.earnings.reduce((total, item) => total + (item.amount || 0), input.baseSalary || 0),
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
            <h2 className="text-base font-semibold">Dados do funcionário</h2>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              Ano de referência: {REFERENCE_YEAR}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput
              id="salario-base"
              label="Salário base"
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
          </div>

          {/* Outros proventos */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Outros proventos</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setInput((current) => ({
                    ...current,
                    earnings: [
                      ...current.earnings,
                      {
                        id: newId(),
                        description: "",
                        amount: 0,
                        inss: true,
                        irrf: true,
                        fgts: true,
                      },
                    ],
                  }))
                }
              >
                <Plus className="size-4" />
                Adicionar rubrica
              </Button>
            </div>

            {input.earnings.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma rubrica adicional. O salário base já incide INSS, IRRF e FGTS.
              </p>
            ) : (
              <ul className="space-y-3">
                {input.earnings.map((item) => (
                  <li key={item.id} className="rounded-lg border border-border p-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_9rem_auto]">
                      <Input
                        aria-label="Descrição da rubrica"
                        placeholder="Descrição (ex.: triênio)"
                        value={item.description}
                        onChange={(event) =>
                          updateEarning(item.id, { description: event.target.value })
                        }
                      />
                      <MoneyInput
                        id={`provento-${item.id}`}
                        label=""
                        value={item.amount}
                        onChange={(value) => updateEarning(item.id, { amount: value })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remover rubrica"
                        onClick={() =>
                          setInput((current) => ({
                            ...current,
                            earnings: current.earnings.filter((each) => each.id !== item.id),
                          }))
                        }
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-4">
                      {(["inss", "irrf", "fgts"] as const).map((field) => (
                        <label
                          key={field}
                          className="flex items-center gap-2 text-sm text-muted-foreground"
                        >
                          <Checkbox
                            checked={item[field]}
                            onCheckedChange={(checked) =>
                              updateEarning(item.id, { [field]: checked === true })
                            }
                          />
                          Incide {field.toUpperCase()}
                        </label>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Outros descontos */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Outros descontos</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setInput((current) => ({
                    ...current,
                    discounts: [
                      ...current.discounts,
                      { id: newId(), description: "", amount: 0, irrfDeductible: false },
                    ],
                  }))
                }
              >
                <Plus className="size-4" />
                Adicionar desconto
              </Button>
            </div>

            {input.discounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum desconto informado (plano de saúde, vale-transporte, pensão alimentícia...).
              </p>
            ) : (
              <ul className="space-y-3">
                {input.discounts.map((item) => (
                  <li key={item.id} className="rounded-lg border border-border p-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_9rem_auto]">
                      <Input
                        aria-label="Descrição do desconto"
                        placeholder="Descrição (ex.: plano de saúde)"
                        value={item.description}
                        onChange={(event) =>
                          updateDiscount(item.id, { description: event.target.value })
                        }
                      />
                      <MoneyInput
                        id={`desconto-${item.id}`}
                        label=""
                        value={item.amount}
                        onChange={(value) => updateDiscount(item.id, { amount: value })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remover desconto"
                        onClick={() =>
                          setInput((current) => ({
                            ...current,
                            discounts: current.discounts.filter((each) => each.id !== item.id),
                          }))
                        }
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>

                    <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                      <Checkbox
                        checked={item.irrfDeductible}
                        onCheckedChange={(checked) =>
                          updateDiscount(item.id, { irrfDeductible: checked === true })
                        }
                      />
                      Dedutível para IRRF
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-numeric text-sm text-muted-foreground">
            Total bruto informado:{" "}
            <span className="font-semibold text-foreground">{formatCurrency(grossPreview)}</span>
          </p>

          <FormActions
            onCalculate={() => setResult(payrollCalculator.calculate(input, REFERENCE_DATE))}
            onClear={() => {
              setInput(emptyInput);
              setResult(null);
            }}
          />
        </div>
      }
      aside={
        <InfoCard title="Como este cálculo é feito">
          O INSS é calculado faixa a faixa (progressivo) e o IRRF usa a tabela mensal de 2026,
          escolhendo automaticamente entre deduções legais e desconto simplificado, com a redução
          da Lei 15.270/2025. O FGTS é encargo do empregador e não reduz o líquido.
        </InfoCard>
      }
      result={
        result && result.ok ? (
          <>
            <ResultCard
              title="Resumo da folha"
              values={result.values}
              {...(result.warnings?.length ? { footnote: result.warnings.join(" ") } : {})}
            />
          </>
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
