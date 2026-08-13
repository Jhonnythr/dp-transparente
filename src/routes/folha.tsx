import { createFileRoute } from "@tanstack/react-router";
import { Info, Settings2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { findRubric, incidenceLabels, type RubricDefinition } from "@/calculations/rubricas";
import {
  DEFAULT_MONTHLY_HOURS,
  payrollCalculator,
  type DiscountItem,
  type EarningItem,
  type PayrollInput,
} from "@/calculations/salary";
import type { CalculationResult } from "@/calculations/types";
import { CalculationMemory } from "@/components/common/CalculationMemory";
import { InfoCard } from "@/components/common/InfoCard";
import { InfoModal } from "@/components/common/InfoModal";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import { ResultCard } from "@/components/common/ResultCard";
import { RubricPicker } from "@/components/common/RubricPicker";
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { SelectField } from "@/components/form/SelectField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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

/** Competência usada para selecionar as tabelas legais vigentes. */
const REFERENCE_DATE = "2026-01-01";
const REFERENCE_YEAR = 2026;

const emptyInput: PayrollInput = {
  baseSalary: 0,
  dependents: 0,
  familyDependents: 0,
  monthlyHours: DEFAULT_MONTHLY_HOURS,
  earnings: [],
  discounts: [],
  referenceDate: REFERENCE_DATE,
};

function newId() {
  return Math.random().toString(36).slice(2, 9);
}

const ADVANCED_WARNING =
  "Alterar manualmente a incidência pode modificar o resultado do cálculo. Utilize esta opção somente quando tiver conhecimento da natureza da rubrica ou quando houver regra específica aplicável ao caso.";

function IncidenceInfo({ rubric }: { rubric: RubricDefinition | null }) {
  if (!rubric) return null;
  return (
    <InfoModal
      trigger={
        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs">
          <Info className="size-3.5" />
          Ver incidências
        </Button>
      }
      title={rubric.name}
      description={rubric.description}
    >
      <p>{rubric.incidenceNote}</p>
      {rubric.esocialNature ? (
        <p className="text-xs">Natureza (eSocial): {rubric.esocialNature}</p>
      ) : null}
      {rubric.sourceLabel ? <p className="text-xs">ⓘ Fonte: {rubric.sourceLabel}</p> : null}
      <p className="text-xs">
        A incidência pode depender da natureza específica da verba e da situação do trabalhador.
        Esta informação é de apoio e não substitui análise do caso concreto.
      </p>
    </InfoModal>
  );
}

function PayrollPage() {
  const meta = getCalculatorMeta("folha")!;
  const [input, setInput] = useState<PayrollInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [customHours, setCustomHours] = useState(false);

  const grossPreview = useMemo(
    () => input.earnings.reduce((total, item) => total + (item.amount || 0), input.baseSalary || 0),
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

  const addEarningFromRubric = (rubric: RubricDefinition) =>
    setInput((current) => ({
      ...current,
      earnings: [
        ...current.earnings,
        {
          id: newId(),
          description: rubric.name,
          amount: 0,
          inss: rubric.incidence.inss,
          irrf: rubric.incidence.irrf,
          fgts: rubric.incidence.fgts,
          rubricId: rubric.id,
        },
      ],
    }));

  const addDiscountFromRubric = (rubric: RubricDefinition) =>
    setInput((current) => ({
      ...current,
      discounts: [
        ...current.discounts,
        {
          id: newId(),
          description: rubric.name,
          amount: 0,
          irrfDeductible: rubric.incidence.irrfDeductible ?? false,
          rubricId: rubric.id,
          ...(rubric.id === "falta"
            ? { absence: { days: 1, type: "dia" as const, discountDsr: false } }
            : {}),
        },
      ],
    }));

  return (
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Dados do funcionário</h2>
            <div className="flex items-center gap-4">
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                Ano de referência: {REFERENCE_YEAR}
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

          {/* Salário-família */}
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

          {/* Proventos */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Adicionar rendimento</h3>
            <RubricPicker kind="earning" referenceDate={REFERENCE_DATE} onSelect={addEarningFromRubric} />

            {input.earnings.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma rubrica adicional. O salário base já incide INSS, IRRF e FGTS.
              </p>
            ) : (
              <ul className="space-y-3">
                {input.earnings.map((item) => {
                  const rubric = item.rubricId ? findRubric(item.rubricId) : null;
                  return (
                    <li key={item.id} className="rounded-lg border border-border p-3">
                      <div className="grid gap-3 sm:grid-cols-[1fr_9rem_auto]">
                        <div className="space-y-1">
                          {rubric && !advanced ? (
                            <p className="text-sm font-medium">{rubric.name}</p>
                          ) : (
                            <Input
                              aria-label="Descrição da rubrica"
                              placeholder="Descrição (ex.: triênio)"
                              value={item.description}
                              onChange={(event) =>
                                updateEarning(item.id, { description: event.target.value })
                              }
                            />
                          )}
                          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            Incidências: {incidenceLabels(item).join(" · ") || "nenhuma"}
                            <IncidenceInfo rubric={rubric} />
                          </p>
                        </div>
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

                      {advanced ? (
                        <div className="mt-3 flex flex-wrap gap-4">
                          {(["inss", "irrf", "fgts"] as const).map((field) => (
                            <label
                              key={field}
                              className="flex items-center gap-2 text-sm text-muted-foreground"
                            >
                              <Checkbox
                                checked={item[field]}
                                onCheckedChange={(checked) =>
                                  updateEarning(item.id, {
                                    [field]: checked === true,
                                    overridden: true,
                                  })
                                }
                              />
                              Incide {field.toUpperCase()}
                            </label>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}

            <details className="rounded-lg border border-dashed border-border p-3 text-sm">
              <summary className="cursor-pointer font-medium">+ Outra rubrica</summary>
              <p className="mt-2 text-xs text-muted-foreground">
                Não encontrou a rubrica que procura? Você pode configurar uma rubrica personalizada.
                Confirme a natureza e as incidências antes de calcular.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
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
                        overridden: true,
                      },
                    ],
                  }))
                }
              >
                Rubrica personalizada
              </Button>
            </details>
          </section>

          {/* Descontos */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Adicionar desconto</h3>
            <RubricPicker
              kind="discount"
              referenceDate={REFERENCE_DATE}
              onSelect={addDiscountFromRubric}
              placeholder="Pesquisar desconto (ex.: falta, plano, pensão)"
            />

            {input.discounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum desconto informado (falta, plano de saúde, vale-transporte, pensão...).
              </p>
            ) : (
              <ul className="space-y-3">
                {input.discounts.map((item) => {
                  const rubric = item.rubricId ? findRubric(item.rubricId) : null;
                  return (
                    <li key={item.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          {rubric ? (
                            <p className="text-sm font-medium">{rubric.name}</p>
                          ) : (
                            <Input
                              aria-label="Descrição do desconto"
                              placeholder="Descrição (ex.: plano de saúde)"
                              value={item.description}
                              onChange={(event) =>
                                updateDiscount(item.id, { description: event.target.value })
                              }
                            />
                          )}
                          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {item.absence ? "Cálculo automático" : "Valor manual"}
                            <IncidenceInfo rubric={rubric} />
                          </p>
                        </div>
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

                      {item.absence ? (
                        <div className="mt-3 space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <NumberField
                              id={`falta-dias-${item.id}`}
                              label="Quantidade de dias de falta"
                              value={item.absence.days}
                              onChange={(value) =>
                                updateDiscount(item.id, {
                                  absence: { ...item.absence!, days: value },
                                })
                              }
                            />
                            <SelectField
                              id={`falta-tipo-${item.id}`}
                              label="Tipo"
                              value={item.absence.type ?? "dia"}
                              onChange={(value) =>
                                updateDiscount(item.id, {
                                  absence: { ...item.absence!, type: value as "dia" | "horas" },
                                })
                              }
                              options={[
                                { value: "dia", label: "Dia completo" },
                                { value: "horas", label: "Horas (em breve)" },
                              ]}
                            />
                          </div>
                          {item.absence.type === "horas" ? (
                            <p className="text-xs text-muted-foreground">
                              O cálculo de falta em horas está em desenvolvimento; nesta versão o
                              desconto considera dias completos.
                            </p>
                          ) : null}
                          <label className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Checkbox
                              checked={item.absence.discountDsr}
                              onCheckedChange={(checked) =>
                                updateDiscount(item.id, {
                                  absence: { ...item.absence!, discountDsr: checked === true },
                                })
                              }
                            />
                            Descontar DSR referente à falta
                          </label>
                          {advanced ? (
                            <NumberField
                              id={`falta-dsr-${item.id}`}
                              label="DSRs a descontar (opcional)"
                              value={item.absence.dsrDays ?? 0}
                              onChange={(value) =>
                                updateDiscount(item.id, {
                                  absence: { ...item.absence!, dsrDays: value },
                                })
                              }
                              hint="Deixe 0 para usar o parâmetro padrão da regra."
                            />
                          ) : null}
                        </div>
                      ) : (
                        <div className="mt-3 grid gap-3 sm:grid-cols-[9rem_1fr]">
                          <MoneyInput
                            id={`desconto-${item.id}`}
                            label=""
                            value={item.amount}
                            onChange={(value) => updateDiscount(item.id, { amount: value })}
                          />
                          {advanced || !rubric ? (
                            <label className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Checkbox
                                checked={item.irrfDeductible}
                                onCheckedChange={(checked) =>
                                  updateDiscount(item.id, {
                                    irrfDeductible: checked === true,
                                    overridden: true,
                                  })
                                }
                              />
                              Dedutível para IRRF
                            </label>
                          ) : (
                            <p className="self-center text-xs text-muted-foreground">
                              {item.irrfDeductible
                                ? "Dedutível da base do IRRF."
                                : "Não reduz a base do IRRF."}
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <p className="text-numeric text-sm text-muted-foreground">
            Total de rendimentos informados:{" "}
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
          As incidências de cada rubrica vêm da biblioteca do CalculaDP, com classificação baseada
          na documentação oficial do eSocial. O INSS é progressivo, o IRRF usa a tabela mensal de
          2026 com a redução da Lei 15.270/2025, o FGTS é encargo do empregador e o salário-família
          usa a cota e o limite da competência.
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
