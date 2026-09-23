import { createFileRoute } from "@tanstack/react-router";
import { FileDown } from "lucide-react";
import { useMemo, useState } from "react";

import {
  RAT_OPTIONS,
  defaultCppApplies,
  employerCostCalculator,
  referenceCppRate,
  referenceRatRate,
  type BenefitItem,
  type EmployerCostInput,
  type PeriodMode,
  type SimplesAnexo,
  type TaxRegime,
} from "@/calculations/employer-cost";
import type { CalculationResult, CalculationValue } from "@/calculations/types";
import { CalculationMemory } from "@/components/common/CalculationMemory";
import { InfoCard } from "@/components/common/InfoCard";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import { ResultCard } from "@/components/common/ResultCard";
import { CheckboxField } from "@/components/form/CheckboxField";
import { FieldWrapper } from "@/components/form/FieldWrapper";
import { FormActions } from "@/components/form/FormActions";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { RadioField } from "@/components/form/RadioField";
import { SelectField } from "@/components/form/SelectField";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import {
  AVAILABLE_YEARS,
  MONTHS,
  competencyLabel,
  competencyToDate,
} from "@/components/payroll/PayrollContextFields";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getCalculatorMeta } from "@/config/calculators";
import { formatCurrency, formatDecimal, formatPercent } from "@/lib/format";

const title = "Custo do funcionário para a empresa: mensal e anual | CalculaDP";
const description =
  "Estime quanto um funcionário custa para a empresa: salário, CPP, RAT, terceiros, FGTS, provisões de férias, 1/3 e 13º, benefícios e custo por período.";

export const Route = createFileRoute("/custo-funcionario")({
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
  component: EmployerCostPage,
});

const DEFAULT_YEAR = 2026;
const DEFAULT_MONTH = "01";

const BENEFIT_PRESETS: Array<{ id: string; label: string }> = [
  { id: "vale-transporte", label: "Vale-transporte" },
  { id: "vale-refeicao", label: "Vale-refeição" },
  { id: "vale-alimentacao", label: "Vale-alimentação" },
  { id: "plano-saude", label: "Plano de saúde" },
  { id: "plano-odontologico", label: "Plano odontológico" },
  { id: "seguro", label: "Seguro" },
  { id: "auxilio", label: "Auxílio" },
  { id: "outros-beneficios", label: "Outros benefícios" },
];

const emptyBenefits = (): BenefitItem[] =>
  BENEFIT_PRESETS.map((preset) => ({ ...preset, companyAmount: 0, employeeDiscount: 0 }));

const REGIME_OPTIONS: Array<{ value: TaxRegime; label: string }> = [
  { value: "simples", label: "Simples Nacional" },
  { value: "lucro-presumido", label: "Lucro Presumido" },
  { value: "lucro-real", label: "Lucro Real" },
  { value: "outro", label: "Outro / personalizado" },
];

const ANEXO_OPTIONS: Array<{ value: SimplesAnexo; label: string }> = [
  { value: "I", label: "Anexo I" },
  { value: "II", label: "Anexo II" },
  { value: "III", label: "Anexo III" },
  { value: "IV", label: "Anexo IV" },
  { value: "V", label: "Anexo V" },
  { value: "desconhecido", label: "Não sei / informar manualmente" },
];

function valuesWithPrefix(values: CalculationValue[], prefix: string): CalculationValue[] {
  return values.filter((value) => value.key.startsWith(`${prefix}.`));
}

function printValue(value: CalculationValue): string {
  if (value.kind === "percent") return formatPercent(value.value);
  if (value.kind === "number") return formatDecimal(value.value);
  return formatCurrency(value.value);
}

function PrintSection({ title, values }: { title: string; values: CalculationValue[] }) {
  if (!values.length) return null;
  return (
    <section className="print-section">
      <h2>{title}</h2>
      <table>
        <tbody>
          {values.map((value) => (
            <tr key={value.key} className={value.emphasis ? "emphasis" : undefined}>
              <td>{value.label}</td>
              <td className="num">
                {value.sign === "negative" ? "− " : ""}
                {printValue(value)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function EmployerCostPage() {
  const meta = getCalculatorMeta("custo-funcionario")!;

  const [year, setYear] = useState(DEFAULT_YEAR);
  const [month, setMonth] = useState(DEFAULT_MONTH);
  const referenceDate = competencyToDate(year, month);

  const [grossSalary, setGrossSalary] = useState(0);
  const [periodMode, setPeriodMode] = useState<PeriodMode>("monthly");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [admissionDate, setAdmissionDate] = useState("");

  const [taxRegime, setTaxRegime] = useState<TaxRegime>("lucro-presumido");
  const [simplesAnexo, setSimplesAnexo] = useState<SimplesAnexo>("I");
  const [cppApplies, setCppApplies] = useState(true);
  const [cppPercent, setCppPercent] = useState(referenceCppRate() * 100);
  const [ratOption, setRatOption] = useState<string>("leve");
  const [ratPercent, setRatPercent] = useState(referenceRatRate("leve") * 100);
  const [terceirosPercent, setTerceirosPercent] = useState(0);

  const [benefits, setBenefits] = useState<BenefitItem[]>(emptyBenefits);
  const [otherMonthlyCost, setOtherMonthlyCost] = useState(0);
  const [dependentsIrrf, setDependentsIrrf] = useState(0);
  const [salarioFamiliaDependents, setSalarioFamiliaDependents] = useState(0);

  const [result, setResult] = useState<CalculationResult | null>(null);

  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const errorOf = (key: string) => (errors[key] ? { error: errors[key]! } : {});

  const input: EmployerCostInput = useMemo(
    () => ({
      grossSalary,
      periodMode,
      referenceYear: year,
      ...(admissionDate ? { admissionDate } : {}),
      ...(periodStart ? { periodStart } : {}),
      ...(periodEnd ? { periodEnd } : {}),
      taxRegime,
      ...(taxRegime === "simples" ? { simplesAnexo } : {}),
      cppApplies,
      cppRate: cppPercent / 100,
      ratRate: ratPercent / 100,
      terceirosRate: terceirosPercent / 100,
      benefits,
      otherMonthlyCost,
      dependentsIrrf,
      salarioFamiliaDependents,
      referenceDate,
    }),
    [
      grossSalary,
      periodMode,
      year,
      admissionDate,
      periodStart,
      periodEnd,
      taxRegime,
      simplesAnexo,
      cppApplies,
      cppPercent,
      ratPercent,
      terceirosPercent,
      benefits,
      otherMonthlyCost,
      dependentsIrrf,
      salarioFamiliaDependents,
      referenceDate,
    ],
  );

  const applyRegime = (regime: TaxRegime, anexo: SimplesAnexo = simplesAnexo) => {
    setTaxRegime(regime);
    setCppApplies(defaultCppApplies(regime, anexo));
  };

  const updateBenefit = (id: string, patch: Partial<BenefitItem>) =>
    setBenefits((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );

  const values = result && result.ok ? result.values : [];

  const regimeLabel =
    REGIME_OPTIONS.find((each) => each.value === taxRegime)?.label ?? taxRegime;
  const anexoLabel =
    taxRegime === "simples"
      ? (ANEXO_OPTIONS.find((each) => each.value === simplesAnexo)?.label ?? simplesAnexo)
      : null;

  return (
    <>
    <div className="print:hidden">
    <CalculatorLayout
      calculator={meta}
      form={
        <div className="space-y-6 rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Dados do funcionário</h2>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              Competência: {competencyLabel(year, month)}
            </span>
          </div>

          <section className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
            <SelectField
              id="custo-ano"
              label="Ano da competência"
              value={String(year)}
              onChange={(value) => setYear(Number(value))}
              options={AVAILABLE_YEARS.map((each) => ({
                value: String(each),
                label: String(each),
              }))}
              explanation="As regras de FGTS, INSS e IRRF aplicadas são as vigentes na competência escolhida."
            />
            <SelectField
              id="custo-mes"
              label="Mês da competência"
              value={month}
              onChange={setMonth}
              options={MONTHS.map((each) => ({ ...each }))}
            />
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyInput
              id="custo-salario"
              label="Salário bruto mensal"
              value={grossSalary}
              onChange={setGrossSalary}
              explanation="Principal componente do custo. O líquido do funcionário não é custo da empresa."
              {...errorOf("grossSalary")}
            />
            <FieldWrapper
              id="custo-admissao"
              label="Data de admissão"
              hint="Opcional. Quando informada, o período é proporcional à permanência."
              {...errorOf("admissionDate")}
            >
              <Input
                id="custo-admissao"
                type="date"
                value={admissionDate}
                onChange={(event) => setAdmissionDate(event.target.value)}
              />
            </FieldWrapper>
          </div>

          <section className="space-y-3 rounded-lg border border-border p-4">
            <RadioField
              name="custo-periodo"
              label="Período do cálculo"
              value={periodMode}
              onChange={(value) => setPeriodMode(value as PeriodMode)}
              options={[
                { value: "monthly", label: "Mensal", description: "Custo estimado de 1 mês." },
                { value: "annual", label: "Anual", description: "Custo estimado de 12 meses." },
                {
                  value: "custom",
                  label: "Período personalizado",
                  description: "Informe data inicial e final.",
                },
              ]}
            />
            {periodMode === "custom" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldWrapper id="custo-inicio" label="Data inicial" {...errorOf("periodStart")}>
                  <Input
                    id="custo-inicio"
                    type="date"
                    value={periodStart}
                    onChange={(event) => setPeriodStart(event.target.value)}
                  />
                </FieldWrapper>
                <FieldWrapper id="custo-fim" label="Data final" {...errorOf("periodEnd")}>
                  <Input
                    id="custo-fim"
                    type="date"
                    value={periodEnd}
                    onChange={(event) => setPeriodEnd(event.target.value)}
                  />
                </FieldWrapper>
              </div>
            ) : null}
          </section>

          <section className="space-y-4 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold">Configuração da empresa</h3>
            <SelectField
              id="custo-regime"
              label="Regime tributário"
              value={taxRegime}
              onChange={(value) => applyRegime(value as TaxRegime)}
              options={REGIME_OPTIONS.map((each) => ({ ...each }))}
              explanation="Os encargos patronais variam conforme regime, atividade e enquadramento — por isso todos os percentuais são configuráveis."
            />
            {taxRegime === "simples" ? (
              <>
                <SelectField
                  id="custo-anexo"
                  label="Anexo do Simples Nacional"
                  value={simplesAnexo}
                  onChange={(value) => {
                    const anexo = value as SimplesAnexo;
                    setSimplesAnexo(anexo);
                    setCppApplies(defaultCppApplies("simples", anexo));
                  }}
                  options={ANEXO_OPTIONS.map((each) => ({ ...each }))}
                />
                <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                  O tratamento da contribuição patronal depende da atividade e do enquadramento. Nas
                  atividades do anexo IV, a contribuição previdenciária patronal não está incluída no
                  DAS da mesma forma que nos demais anexos e deve ser considerada conforme as regras
                  próprias.
                </p>
              </>
            ) : null}
          </section>

          <section className="space-y-4 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold">Encargos previdenciários da empresa</h3>
            <CheckboxField
              id="custo-cpp-aplica"
              label="Contribuição patronal (CPP) devida fora do DAS"
              checked={cppApplies}
              onChange={setCppApplies}
              hint="Empresas em geral: 20%. Desmarque quando a contribuição já estiver recolhida no DAS."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                id="custo-cpp"
                label="CPP patronal"
                value={cppPercent}
                onChange={setCppPercent}
                min={0}
                max={100}
                step={0.01}
                suffix="%"
                disabled={!cppApplies}
              />
              <NumberField
                id="custo-terceiros"
                label="Terceiros / outras entidades"
                value={terceirosPercent}
                onChange={setTerceirosPercent}
                min={0}
                max={100}
                step={0.01}
                suffix="%"
                hint="Depende do enquadramento da empresa. Informe o percentual aplicável."
              />
            </div>
            <SelectField
              id="custo-rat"
              label="RAT"
              value={ratOption}
              onChange={(value) => {
                setRatOption(value);
                if (value !== "custom") setRatPercent(referenceRatRate(value as "leve") * 100);
              }}
              options={[
                ...RAT_OPTIONS.map((each) => ({ value: each.value, label: each.label })),
                { value: "custom", label: "Personalizado" },
              ]}
            />
            {ratOption === "custom" ? (
              <NumberField
                id="custo-rat-personalizado"
                label="RAT personalizado"
                value={ratPercent}
                onChange={setRatPercent}
                min={0}
                max={100}
                step={0.01}
                suffix="%"
              />
            ) : null}
          </section>

          <section className="space-y-4 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold">Benefícios / custos adicionais</h3>
            <p className="text-xs text-muted-foreground">
              Informe o valor mensal pago pela empresa e, quando houver, a parcela descontada do
              funcionário. Somente a parcela suportada pela empresa entra no custo.
            </p>
            <div className="space-y-3">
              {benefits.map((item) => (
                <div key={item.id} className="grid gap-3 sm:grid-cols-2">
                  <MoneyInput
                    id={`beneficio-${item.id}`}
                    label={item.label}
                    value={item.companyAmount}
                    onChange={(value) => updateBenefit(item.id, { companyAmount: value })}
                  />
                  <MoneyInput
                    id={`beneficio-${item.id}-desconto`}
                    label="Desconto do funcionário"
                    value={item.employeeDiscount ?? 0}
                    onChange={(value) => updateBenefit(item.id, { employeeDiscount: value })}
                  />
                </div>
              ))}
            </div>
            <MoneyInput
              id="custo-outros"
              label="Outros custos mensais"
              value={otherMonthlyCost}
              onChange={setOtherMonthlyCost}
              hint="Qualquer despesa recorrente relacionada ao funcionário."
            />
          </section>

          <section className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
            <NumberField
              id="custo-dependentes-irrf"
              label="Dependentes para IRRF"
              value={dependentsIrrf}
              onChange={setDependentsIrrf}
              hint="Usado apenas para mostrar os descontos do funcionário."
            />
            <NumberField
              id="custo-dependentes-sf"
              label="Dependentes para salário-família"
              value={salarioFamiliaDependents}
              onChange={setSalarioFamiliaDependents}
              hint="Exibido separadamente, sem entrar no custo empresarial."
            />
          </section>

          <FormActions
            calculateLabel="Calcular custo"
            onCalculate={() => setResult(employerCostCalculator.calculate(input, referenceDate))}
            onClear={() => {
              setGrossSalary(0);
              setPeriodMode("monthly");
              setPeriodStart("");
              setPeriodEnd("");
              setAdmissionDate("");
              setBenefits(emptyBenefits());
              setOtherMonthlyCost(0);
              setDependentsIrrf(0);
              setSalarioFamiliaDependents(0);
              setResult(null);
            }}
          />
        </div>
      }
      aside={
        <InfoCard title="Como esta estimativa é feita">
          {`O custo considera salário, FGTS, CPP, RAT e terceiros conforme a configuração informada, mais as provisões de 13º (salário ÷ 12), férias (salário ÷ 12) e 1/3 (salário ÷ 36) com os encargos correspondentes. INSS e IRRF do funcionário são descontos dele e não entram no custo da empresa.`}
        </InfoCard>
      }
      result={
        result && result.ok ? (
          <div className="space-y-6">
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={() => window.print()}>
                <FileDown className="size-4" />
                Salvar em PDF
              </Button>
            </div>
            <ResultCard
              title="Resumo do custo"
              values={valuesWithPrefix(values, "resumo")}
              footnote="Estimativa de custo trabalhista — não é folha oficial nem guia de recolhimento."
            />
            <ResultCard title="Custo mensal" values={valuesWithPrefix(values, "mensal")} />
            <ResultCard title="Custo anual" values={valuesWithPrefix(values, "anual")} />
            {periodMode !== "monthly" ? (
              <ResultCard
                title="Custo do período"
                values={valuesWithPrefix(values, "periodo")}
              />
            ) : null}
            <ResultCard
              title="Descontos do funcionário (não são custo da empresa)"
              values={valuesWithPrefix(values, "descontos")}
            />
            {result.warnings?.length ? (
              <div className="rounded-xl border border-border bg-card p-5 shadow-card">
                <h3 className="text-sm font-semibold">Sobre esta estimativa</h3>
                <ul className="mt-2 space-y-2 text-xs text-muted-foreground">
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <PendingCalculation
            {...(result && !result.ok ? { message: result.message } : {})}
            detail="Informe o salário, o período e os encargos patronais da empresa e clique em Calcular para ver o custo mensal, anual e por período."
          />
        )
      }
      memory={
        result && result.ok ? (
          <CalculationMemory steps={result.steps} appliedRules={result.appliedRules} />
        ) : undefined
      }
    />
    </div>

    {result && result.ok ? (
      <div className="print-report hidden print:block">
        <header>
          <h1>Custo do funcionário para a empresa</h1>
          <p>CalculaDP — estimativa de custo trabalhista</p>
        </header>

        <section className="print-section">
          <h2>Dados informados</h2>
          <table>
            <tbody>
              <tr>
                <td>Salário bruto mensal</td>
                <td className="num">{formatCurrency(grossSalary)}</td>
              </tr>
              <tr>
                <td>Competência</td>
                <td className="num">{competencyLabel(year, month)}</td>
              </tr>
              <tr>
                <td>Regime tributário</td>
                <td className="num">
                  {regimeLabel}
                  {anexoLabel ? ` — ${anexoLabel}` : ""}
                </td>
              </tr>
              <tr>
                <td>CPP patronal</td>
                <td className="num">
                  {cppApplies ? formatPercent(cppPercent / 100) : "Não devida fora do DAS"}
                </td>
              </tr>
              <tr>
                <td>RAT</td>
                <td className="num">{formatPercent(ratPercent / 100)}</td>
              </tr>
              <tr>
                <td>Terceiros / outras entidades</td>
                <td className="num">{formatPercent(terceirosPercent / 100)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <PrintSection title="Resumo do custo" values={valuesWithPrefix(values, "resumo")} />
        <PrintSection title="Custo mensal" values={valuesWithPrefix(values, "mensal")} />
        <PrintSection title="Custo anual" values={valuesWithPrefix(values, "anual")} />
        {periodMode !== "monthly" ? (
          <PrintSection title="Custo do período" values={valuesWithPrefix(values, "periodo")} />
        ) : null}
        <PrintSection
          title="Descontos do funcionário (não são custo da empresa)"
          values={valuesWithPrefix(values, "descontos")}
        />

        <footer>
          <p>
            Estimativa de custo trabalhista — não é folha oficial nem guia de recolhimento.
            O custo real pode variar conforme regime tributário, atividade, convenção coletiva
            e particularidades da empresa.
          </p>
          <p>Gerado pelo CalculaDP em {new Date().toLocaleDateString("pt-BR")}.</p>
        </footer>
      </div>
    ) : null}
    </>
  );
}
