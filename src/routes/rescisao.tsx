import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import type { DiscountItem } from "@/calculations/salary";
import {
  FIXED_TERM_REASONS,
  REASON_LABELS,
  reasonRules,
  terminationCalculator,
  terminationInfo,
  type ContractType,
  type TerminationInput,
  type TerminationReason,
} from "@/calculations/termination";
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
import { DiscountsSection } from "@/components/payroll/RubricSections";
import { Input } from "@/components/ui/input";
import { getCalculatorMeta } from "@/config/calculators";
import { formatDate } from "@/lib/format";

const title = "Calculadora de rescisão trabalhista 2026 | CalculaDP";
const description =
  "Calcule a rescisão por modalidade: saldo de salário, aviso prévio proporcional, 13º e férias, INSS, IRRF, FGTS e multa, com memória de cálculo.";

export const Route = createFileRoute("/rescisao")({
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
  component: TerminationPage,
});

const emptyInput: TerminationInput = {
  grossSalary: 0,
  averages: 0,
  admissionDate: "",
  terminationDate: "",
  reason: "sem-justa-causa",
  contractType: "indeterminado",
  noticeMode: "indenizado",
  employeeNotice: "cumprido",
  vestedVacationPeriods: 0,
  doubleVacationPeriods: 0,
  fgtsBalance: 0,
  fgtsPreviousMonth: 0,
  employeeIndemnity: 0,
  dependents: 0,
  discounts: [],
};

function TerminationPage() {
  const meta = getCalculatorMeta("rescisao")!;
  const [input, setInput] = useState<TerminationInput>(emptyInput);
  const [result, setResult] = useState<CalculationResult | null>(null);
  const update = <K extends keyof TerminationInput>(key: K, value: TerminationInput[K]) =>
    setInput((c) => ({ ...c, [key]: value }));

  const fixedTerm = input.contractType !== "indeterminado";
  const reasons = (Object.keys(REASON_LABELS) as TerminationReason[]).filter(
    (r) => fixedTerm || !FIXED_TERM_REASONS.includes(r),
  );
  const rules = reasonRules(input.reason);
  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const err = (k: string) => (errors[k] ? { error: errors[k]! } : {});
  const referenceDate = input.terminationDate || new Date().toISOString().slice(0, 10);
  const info = result ? terminationInfo(result) : null;
  const pick = (prefix: string) =>
    result && result.ok ? result.values.filter((v) => v.key.startsWith(prefix)) : [];

  return (
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <h2 className="text-base font-semibold">Dados da rescisão</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id="tipo-contrato"
              label="Tipo de contrato"
              value={input.contractType ?? "indeterminado"}
              onChange={(v) => {
                const ct = v as ContractType;
                setInput((c) => ({
                  ...c,
                  contractType: ct,
                  reason:
                    ct === "indeterminado" && FIXED_TERM_REASONS.includes(c.reason)
                      ? "sem-justa-causa"
                      : c.reason,
                }));
              }}
              options={[
                { value: "indeterminado", label: "Prazo indeterminado" },
                { value: "determinado", label: "Prazo determinado" },
                { value: "experiencia", label: "Contrato de experiência" },
              ]}
            />
            <SelectField
              id="motivo"
              label="Motivo do desligamento"
              value={input.reason}
              onChange={(v) => update("reason", v as TerminationReason)}
              options={reasons.map((r) => ({ value: r, label: REASON_LABELS[r] }))}
            />
            <FieldWrapper id="admissao" label="Data de admissão" {...err("admissionDate")}>
              <Input id="admissao" type="date" value={input.admissionDate}
                onChange={(e) => update("admissionDate", e.target.value)} />
            </FieldWrapper>
            <FieldWrapper id="desligamento" label="Data do desligamento" {...err("terminationDate")}>
              <Input id="desligamento" type="date" value={input.terminationDate}
                onChange={(e) => update("terminationDate", e.target.value)} />
            </FieldWrapper>
            {fixedTerm ? (
              <>
                <FieldWrapper id="termino-previsto" label="Data prevista de término" {...err("contractEndDate")}>
                  <Input id="termino-previsto" type="date" value={input.contractEndDate ?? ""}
                    onChange={(e) => update("contractEndDate", e.target.value)} />
                </FieldWrapper>
                <CheckboxField id="clausula" label="Possui cláusula assecuratória (art. 481)"
                  checked={!!input.reciprocalClause}
                  onChange={(v: boolean) => update("reciprocalClause", v)} />
              </>
            ) : null}
            <MoneyInput id="salario" label="Última remuneração mensal bruta" value={input.grossSalary}
              onChange={(v) => update("grossSalary", v)} {...err("grossSalary")} />
            <MoneyInput id="medias" label="Médias de variáveis (opcional)" value={input.averages ?? 0}
              onChange={(v) => update("averages", v)}
              explanation="Média informada manualmente (horas extras, comissões, adicionais)." />
            {rules.notice === "employer" || rules.notice === "employer-half" ? (
              <SelectField id="aviso" label="Aviso prévio" value={input.noticeMode ?? "indenizado"}
                onChange={(v) => update("noticeMode", v as TerminationInput["noticeMode"])}
                options={[
                  { value: "indenizado", label: "Indenizado" },
                  { value: "trabalhado", label: "Trabalhado" },
                  { value: "nao-devido", label: "Não devido" },
                ]}
                explanation="Aviso proporcional: 30 dias + 3 por ano completo, até 90 dias (Lei 12.506/2011)." />
            ) : null}
            {rules.notice === "employee" ? (
              <SelectField id="aviso-empregado" label="Aviso prévio do empregado"
                value={input.employeeNotice ?? "cumprido"}
                onChange={(v) => update("employeeNotice", v as TerminationInput["employeeNotice"])}
                options={[
                  { value: "cumprido", label: "Cumprido" },
                  { value: "nao-cumprido", label: "Não cumprido (desconto)" },
                  { value: "dispensado", label: "Dispensado pelo empregador" },
                ]} />
            ) : null}
            {input.reason === "antecipada-empregado" ? (
              <MoneyInput id="art480" label="Indenização art. 480 (informada)" value={input.employeeIndemnity ?? 0}
                onChange={(v) => update("employeeIndemnity", v)}
                explanation="Só desconta se houver prejuízo comprovado; não é automática." />
            ) : null}
            <NumberField id="ferias-vencidas" label="Períodos de férias vencidas" value={input.vestedVacationPeriods ?? 0}
              max={5} onChange={(v) => update("vestedVacationPeriods", v)} />
            <NumberField id="ferias-dobro" label="Desses, quantos em dobro" value={input.doubleVacationPeriods ?? 0}
              max={input.vestedVacationPeriods ?? 0} onChange={(v) => update("doubleVacationPeriods", v)}
              explanation="Informe apenas se confirmou que o prazo de concessão foi ultrapassado." />
            <MoneyInput id="fgts-base" label="Base do FGTS para fins rescisórios" value={input.fgtsBalance ?? 0}
              onChange={(v) => update("fgtsBalance", v)}
              explanation="Consulte o extrato do FGTS. A multa é calculada sobre este valor." />
            <MoneyInput id="fgts-anterior" label="FGTS do mês anterior não recolhido" value={input.fgtsPreviousMonth ?? 0}
              onChange={(v) => update("fgtsPreviousMonth", v)} />
            <NumberField id="dependentes" label="Dependentes para IRRF" value={input.dependents}
              onChange={(v) => update("dependents", v)} />
          </div>

          <DiscountsSection
            items={input.discounts ?? []}
            referenceDate={referenceDate}
            advanced={false}
            onAdd={(item: DiscountItem) => update("discounts", [...(input.discounts ?? []), item])}
            onUpdate={(id, patch) =>
              update("discounts", (input.discounts ?? []).map((d) => (d.id === id ? { ...d, ...patch } : d)))
            }
            onRemove={(id) => update("discounts", (input.discounts ?? []).filter((d) => d.id !== id))}
          />

          <FormActions
            onCalculate={() => setResult(terminationCalculator.calculate(input, referenceDate))}
            onClear={() => {
              setInput(emptyInput);
              setResult(null);
            }}
          />
        </div>
      }
      aside={
        rules.warning ? <InfoCard tone="accent" title="Atenção">{rules.warning}</InfoCard> : null
      }
      result={
        result && result.ok ? (
          <div className="space-y-6">
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Líquido da rescisão
              </p>
              <p className="text-numeric text-3xl font-bold text-primary">
                {result.values.find((v) => v.key === "net")
                  ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
                      result.values.find((v) => v.key === "net")!.value,
                    )
                  : "—"}
              </p>
              {info ? (
                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                  <li>Modalidade: {info.reasonLabel}</li>
                  <li>Tempo de serviço: {info.serviceTime}</li>
                  {info.noticeDays ? <li>Aviso: {info.noticeDays} dias · data projetada {formatDate(info.projectedDate)}</li> : null}
                  <li>Prazo de pagamento: até {formatDate(info.deadline)} (art. 477, §6º)</li>
                  <li>Saque do FGTS: {info.withdrawal}</li>
                  <li>Seguro-desemprego: {info.unemployment === "potencial" ? "potencialmente sim" : info.unemployment === "nao" ? "não" : "depende de análise"}</li>
                </ul>
              ) : null}
            </div>
            <ResultCard title="Verbas rescisórias" values={pick("verbas.")} />
            <ResultCard title="Descontos do trabalhador" values={pick("descontos.")} />
            <ResultCard title="FGTS e multa (encargo da empresa)" values={pick("fgts.")}
              footnote="Esses valores não estão incluídos no líquido da rescisão." />
            {result.warnings?.length ? (
              <InfoCard tone="accent" title="Observações">
                <ul className="list-disc space-y-1 pl-4">
                  {result.warnings.map((w) => <li key={w}>{w}</li>)}
                </ul>
              </InfoCard>
            ) : null}
          </div>
        ) : result && !result.ok ? (
          <PendingCalculation detail={result.message} />
        ) : undefined
      }
      memory={
        result && result.ok ? (
          <CalculationMemory steps={result.steps} appliedRules={result.appliedRules} />
        ) : undefined
      }
    />
  );
}
