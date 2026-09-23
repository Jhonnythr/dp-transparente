import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import { fromCents, multiplyCents, sumCents, toCents } from "@/lib/money";

import { computeFgts } from "../fgts";
import { computeInss, ruleReference } from "../inss";
import { computeIrrf } from "../irrf";
import { findRule, todayISO } from "../rules";
import { computeSalarioFamilia } from "../salario-familia";
import type {
  AppliedRuleReference,
  CalculationResult,
  CalculationStep,
  CalculationValue,
  Calculator,
} from "../types";

/* ------------------------------------------------------------------ *
 * Tipos de entrada
 * ------------------------------------------------------------------ */

export type TaxRegime = "simples" | "lucro-presumido" | "lucro-real" | "outro";
export type SimplesAnexo = "I" | "II" | "III" | "IV" | "V" | "desconhecido";
export type PeriodMode = "monthly" | "annual" | "custom";

export interface BenefitItem {
  id: string;
  label: string;
  /** Valor mensal pago pela empresa. */
  companyAmount: number;
  /** Parcela descontada do funcionário (não é custo da empresa). */
  employeeDiscount?: number;
}

export interface EmployerCostInput {
  grossSalary: number;
  periodMode: PeriodMode;
  /** Ano de referência da visão anual (padrão: ano da competência). */
  referenceYear?: number;
  admissionDate?: string;
  periodStart?: string;
  periodEnd?: string;
  taxRegime: TaxRegime;
  simplesAnexo?: SimplesAnexo;
  /** Se a contribuição patronal (CPP) é devida fora do DAS. */
  cppApplies: boolean;
  /** Alíquota decimal da CPP (ex.: 0.2). */
  cppRate: number;
  /** Alíquota decimal do RAT (ex.: 0.01). */
  ratRate: number;
  /** Alíquota decimal de terceiros/outras entidades. */
  terceirosRate: number;
  benefits?: BenefitItem[];
  otherMonthlyCost?: number;
  /** Dependentes para IRRF (apenas informativo: desconto do funcionário). */
  dependentsIrrf?: number;
  /** Dependentes para salário-família (exibido separadamente). */
  salarioFamiliaDependents?: number;
  referenceDate?: string;
}

/* ------------------------------------------------------------------ *
 * Referências legais / padrões de configuração
 * ------------------------------------------------------------------ */

export function encargosReference(referenceDate: string = todayISO()) {
  return findRule("encargos-empresa", referenceDate);
}

export function referenceCppRate(referenceDate?: string): number {
  return encargosReference(referenceDate)?.referenceValues?.["cpp"] ?? 0.2;
}

export const RAT_OPTIONS = [
  { value: "leve", label: "1% — risco leve", key: "ratLeve" },
  { value: "medio", label: "2% — risco médio", key: "ratMedio" },
  { value: "grave", label: "3% — risco grave", key: "ratGrave" },
] as const;

export function referenceRatRate(
  option: (typeof RAT_OPTIONS)[number]["value"],
  referenceDate?: string,
): number {
  const key = RAT_OPTIONS.find((each) => each.value === option)?.key ?? "ratLeve";
  return encargosReference(referenceDate)?.referenceValues?.[key] ?? 0.01;
}

/**
 * A CPP do Simples Nacional depende da atividade/anexo: nos anexos I, II, III e
 * V a contribuição patronal é recolhida dentro do DAS; nas atividades do anexo
 * IV ela é devida fora do DAS, conforme regras próprias.
 */
export function defaultCppApplies(regime: TaxRegime, anexo?: SimplesAnexo): boolean {
  if (regime !== "simples") return true;
  return anexo === "IV";
}

export const VACATION_THIRD_FRACTION = 1 / 3;
export const MONTHS_IN_YEAR = 12;

/* ------------------------------------------------------------------ *
 * Período
 * ------------------------------------------------------------------ */

export interface PeriodBreakdown {
  start: string;
  end: string;
  /** Meses considerados (mês incompleto entra como fração de 30 dias). */
  monthsFraction: number;
  /** Avos aplicáveis a 13º e férias (mês com 15 dias ou mais = 1 avo). */
  avos: number;
  days: number;
  label: string;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function isoOf(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function partsOf(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split("-").map(Number);
  return { year: year ?? 0, month: month ?? 1, day: day ?? 1 };
}

function isValidISO(iso: string | undefined): iso is string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const { year, month, day } = partsOf(iso);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

function maxISO(a: string, b?: string): string {
  return b && b > a ? b : a;
}

/** Percorre mês a mês o intervalo e devolve meses (fração) e avos. */
export function periodBreakdown(start: string, end: string): PeriodBreakdown {
  let monthsFraction = 0;
  let avos = 0;
  let days = 0;

  let { year, month } = partsOf(start);
  const last = partsOf(end);

  while (year < last.year || (year === last.year && month <= last.month)) {
    const total = daysInMonth(year, month);
    const monthStart = isoOf(year, month, 1);
    const monthEnd = isoOf(year, month, total);

    const from = monthStart > start ? monthStart : start;
    const to = monthEnd < end ? monthEnd : end;
    const covered = partsOf(to).day - partsOf(from).day + 1;

    if (covered > 0) {
      days += covered;
      monthsFraction += covered >= total ? 1 : Math.min(covered / 30, 1);
      if (covered >= 15) avos += 1;
    }

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return {
    start,
    end,
    monthsFraction,
    avos,
    days,
    label: `${formatDate(start)} a ${formatDate(end)}`,
  };
}

/* ------------------------------------------------------------------ *
 * Blocos de custo
 * ------------------------------------------------------------------ */

export interface CostBlock {
  months: number;
  avos: number;
  /** Custo direto */
  salary: number;
  fgtsSalary: number;
  cpp: number;
  rat: number;
  terceiros: number;
  benefits: number;
  otherCosts: number;
  directTotal: number;
  /** Provisões */
  thirteenth: number;
  vacation: number;
  vacationThird: number;
  fgtsProvisions: number;
  patronalProvisions: number;
  provisionsTotal: number;
  /** Totais */
  total: number;
  aboveSalary: number;
  chargesRateOverSalary: number;
}

interface BlockConfig {
  salaryCents: number;
  benefitsCents: number;
  otherCents: number;
  cppRate: number;
  ratRate: number;
  terceirosRate: number;
  fgtsRate: number;
}

function buildBlock(config: BlockConfig, months: number, avos: number): CostBlock {
  const salaryCents = multiplyCents(config.salaryCents, months);
  const benefitsCents = multiplyCents(config.benefitsCents, months);
  const otherCents = multiplyCents(config.otherCents, months);

  const fgtsSalaryCents = multiplyCents(salaryCents, config.fgtsRate);
  const cppCents = multiplyCents(salaryCents, config.cppRate);
  const ratCents = multiplyCents(salaryCents, config.ratRate);
  const terceirosCents = multiplyCents(salaryCents, config.terceirosRate);

  const directCents = sumCents([
    salaryCents,
    fgtsSalaryCents,
    cppCents,
    ratCents,
    terceirosCents,
    benefitsCents,
    otherCents,
  ]);

  const avosFactor = avos / MONTHS_IN_YEAR;
  const thirteenthCents = multiplyCents(config.salaryCents, avosFactor);
  const vacationCents = multiplyCents(config.salaryCents, avosFactor);
  const vacationThirdCents = multiplyCents(vacationCents, VACATION_THIRD_FRACTION);

  const provisionBaseCents = sumCents([thirteenthCents, vacationCents, vacationThirdCents]);
  const fgtsProvisionsCents = multiplyCents(provisionBaseCents, config.fgtsRate);
  const patronalProvisionsCents = multiplyCents(
    provisionBaseCents,
    config.cppRate + config.ratRate + config.terceirosRate,
  );

  const provisionsCents = sumCents([
    provisionBaseCents,
    fgtsProvisionsCents,
    patronalProvisionsCents,
  ]);

  const totalCents = directCents + provisionsCents;
  const aboveSalaryCents = totalCents - salaryCents;

  return {
    months,
    avos,
    salary: fromCents(salaryCents),
    fgtsSalary: fromCents(fgtsSalaryCents),
    cpp: fromCents(cppCents),
    rat: fromCents(ratCents),
    terceiros: fromCents(terceirosCents),
    benefits: fromCents(benefitsCents),
    otherCosts: fromCents(otherCents),
    directTotal: fromCents(directCents),
    thirteenth: fromCents(thirteenthCents),
    vacation: fromCents(vacationCents),
    vacationThird: fromCents(vacationThirdCents),
    fgtsProvisions: fromCents(fgtsProvisionsCents),
    patronalProvisions: fromCents(patronalProvisionsCents),
    provisionsTotal: fromCents(provisionsCents),
    total: fromCents(totalCents),
    aboveSalary: fromCents(aboveSalaryCents),
    chargesRateOverSalary: salaryCents > 0 ? aboveSalaryCents / salaryCents : 0,
  };
}

export interface EmployerCostComputation {
  referenceDate: string;
  period: PeriodBreakdown;
  periodMode: PeriodMode;
  monthly: CostBlock;
  annual: CostBlock;
  periodBlock: CostBlock;
  averageMonthly: number;
  fgtsRate: number;
  cppRate: number;
  ratRate: number;
  terceirosRate: number;
  benefitsMonthly: number;
  employeeInss: number;
  employeeIrrf: number;
  employeeNet: number;
  salarioFamilia: number;
  salarioFamiliaReason: string;
  appliedRules: AppliedRuleReference[];
  warnings: string[];
}

export function computeEmployerCost(
  input: EmployerCostInput,
  fallbackDate: string = todayISO(),
): { ok: true; computation: EmployerCostComputation } | { ok: false; result: CalculationResult } {
  const referenceDate = input.referenceDate ?? fallbackDate;
  const fieldErrors: Record<string, string> = {};

  if (!(input.grossSalary > 0)) {
    fieldErrors["grossSalary"] = "Informe o salário bruto mensal.";
  }

  if (input.admissionDate && !isValidISO(input.admissionDate)) {
    fieldErrors["admissionDate"] = "Data de admissão inválida.";
  }

  let start: string;
  let end: string;

  if (input.periodMode === "custom") {
    if (!isValidISO(input.periodStart)) fieldErrors["periodStart"] = "Informe a data inicial.";
    if (!isValidISO(input.periodEnd)) fieldErrors["periodEnd"] = "Informe a data final.";
    start = input.periodStart ?? referenceDate;
    end = input.periodEnd ?? referenceDate;
    if (isValidISO(start) && isValidISO(end) && end < start) {
      fieldErrors["periodEnd"] = "A data final deve ser posterior à data inicial.";
    }
  } else if (input.periodMode === "annual") {
    const year = input.referenceYear ?? partsOf(referenceDate).year;
    start = isoOf(year, 1, 1);
    end = isoOf(year, 12, 31);
  } else {
    const { year, month } = partsOf(referenceDate);
    start = isoOf(year, month, 1);
    end = isoOf(year, month, daysInMonth(year, month));
  }

  const admission = input.admissionDate;
  if (admission && isValidISO(admission) && admission > end) {
    fieldErrors["admissionDate"] = "A admissão é posterior ao fim do período informado.";
  }

  if (Object.keys(fieldErrors).length) {
    return {
      ok: false,
      result: {
        ok: false,
        reason: "invalid-input",
        message: "Revise os dados informados para estimar o custo.",
        fieldErrors,
      },
    };
  }

  const admissionApplied = Boolean(
    admission && isValidISO(admission) && admission > start && admission <= end,
  );
  const effectiveStart = maxISO(start, admissionApplied ? admission : undefined);
  const period = periodBreakdown(effectiveStart, end);

  const fgtsProbe = computeFgts(input.grossSalary, referenceDate);
  if (!fgtsProbe) {
    return {
      ok: false,
      result: {
        ok: false,
        reason: "missing-rule",
        message: "Não há regra de FGTS registrada para a competência informada.",
      },
    };
  }

  const cppRate = input.cppApplies ? Math.max(0, input.cppRate) : 0;
  const ratRate = Math.max(0, input.ratRate);
  const terceirosRate = Math.max(0, input.terceirosRate);

  const benefits = input.benefits ?? [];
  const benefitsCents = sumCents(
    benefits.map((item) =>
      Math.max(0, toCents(item.companyAmount) - Math.max(0, toCents(item.employeeDiscount ?? 0))),
    ),
  );

  const config: BlockConfig = {
    salaryCents: Math.max(0, toCents(input.grossSalary)),
    benefitsCents,
    otherCents: Math.max(0, toCents(input.otherMonthlyCost ?? 0)),
    cppRate,
    ratRate,
    terceirosRate,
    fgtsRate: fgtsProbe.rate,
  };

  const monthly = buildBlock(config, 1, 1);
  const annual = buildBlock(config, MONTHS_IN_YEAR, MONTHS_IN_YEAR);
  const periodBlock = buildBlock(config, period.monthsFraction, period.avos);

  const inss = computeInss(input.grossSalary, referenceDate);
  const irrf = computeIrrf(
    {
      taxableEarnings: input.grossSalary,
      inss: inss?.total ?? 0,
      dependents: input.dependentsIrrf ?? 0,
    },
    referenceDate,
  );
  const salarioFamilia = computeSalarioFamilia(
    input.grossSalary,
    input.salarioFamiliaDependents ?? 0,
    referenceDate,
  );

  const appliedRules: AppliedRuleReference[] = [ruleReference(fgtsProbe.rule)];
  const encargosRule = encargosReference(referenceDate);
  if (encargosRule) appliedRules.push(ruleReference(encargosRule));
  if (inss) appliedRules.push(ruleReference(inss.rule));
  if (irrf) appliedRules.push(ruleReference(irrf.rule));
  if (salarioFamilia) appliedRules.push(ruleReference(salarioFamilia.rule));

  const warnings: string[] = [
    "O custo apresentado é uma estimativa baseada nas informações fornecidas e nas premissas selecionadas. O custo real pode variar conforme regime tributário, atividade, RAT, terceiros, convenção coletiva, benefícios, rubricas, afastamentos, horas extras, adicionais e outras particularidades da empresa.",
  ];

  if (input.taxRegime === "simples") {
    warnings.push(
      input.simplesAnexo === "IV"
        ? "Simples Nacional, anexo IV: a contribuição previdenciária patronal não está incluída no DAS e foi considerada conforme os percentuais informados."
        : input.simplesAnexo === "desconhecido"
          ? "Simples Nacional sem anexo definido: a contribuição patronal não foi aplicada automaticamente. Confirme o enquadramento da atividade e configure os percentuais se a CPP for devida fora do DAS."
          : `Simples Nacional, anexo ${input.simplesAnexo ?? "informado"}: a contribuição previdenciária patronal é recolhida dentro do DAS, por isso não foi somada como encargo separado. O FGTS continua sendo devido.`,
    );
  }

  if (terceirosRate === 0) {
    warnings.push(
      "Nenhum percentual de terceiros/outras entidades foi informado: o valor depende do enquadramento da empresa e não é aplicado automaticamente.",
    );
  }

  if (admissionApplied) {
    warnings.push(
      `Admissão em ${formatDate(admission!)}: o período considerado começa na admissão (${period.label}), com 13º e férias proporcionais em ${period.avos}/12 avos.`,
    );
  }

  if (input.periodMode === "custom") {
    warnings.push(
      "Período personalizado: o cálculo contempla apenas o intervalo informado e não inclui verbas de rescisão (aviso prévio, multa do FGTS, férias indenizadas ou 13º rescisório).",
    );
  }

  return {
    ok: true,
    computation: {
      referenceDate,
      period,
      periodMode: input.periodMode,
      monthly,
      annual,
      periodBlock,
      averageMonthly:
        period.monthsFraction > 0
          ? fromCents(Math.round(toCents(periodBlock.total) / period.monthsFraction))
          : 0,
      fgtsRate: fgtsProbe.rate,
      cppRate,
      ratRate,
      terceirosRate,
      benefitsMonthly: fromCents(benefitsCents),
      employeeInss: inss?.total ?? 0,
      employeeIrrf: irrf?.tax ?? 0,
      employeeNet: fromCents(
        Math.max(
          0,
          toCents(input.grossSalary) -
            toCents(inss?.total ?? 0) -
            toCents(irrf?.tax ?? 0) +
            toCents(salarioFamilia?.amount ?? 0),
        ),
      ),
      salarioFamilia: salarioFamilia?.amount ?? 0,
      salarioFamiliaReason: salarioFamilia?.reason ?? "",
      appliedRules,
      warnings,
    },
  };
}

/* ------------------------------------------------------------------ *
 * Apresentação
 * ------------------------------------------------------------------ */

function blockValues(prefix: string, block: CostBlock): CalculationValue[] {
  return [
    { key: `${prefix}.salario`, label: "Salário bruto", value: block.salary },
    { key: `${prefix}.fgts`, label: "FGTS sobre salário", value: block.fgtsSalary },
    { key: `${prefix}.cpp`, label: "CPP patronal", value: block.cpp },
    { key: `${prefix}.rat`, label: "RAT", value: block.rat },
    { key: `${prefix}.terceiros`, label: "Terceiros / outras entidades", value: block.terceiros },
    { key: `${prefix}.beneficios`, label: "Benefícios (parcela da empresa)", value: block.benefits },
    { key: `${prefix}.outros`, label: "Outros custos", value: block.otherCosts },
    {
      key: `${prefix}.direto`,
      label: "Custo direto",
      value: block.directTotal,
      emphasis: true,
    },
    { key: `${prefix}.decimo`, label: "Provisão de 13º salário", value: block.thirteenth },
    { key: `${prefix}.ferias`, label: "Provisão de férias", value: block.vacation },
    { key: `${prefix}.terco`, label: "Provisão do 1/3 de férias", value: block.vacationThird },
    {
      key: `${prefix}.fgts-provisoes`,
      label: "FGTS sobre provisões",
      value: block.fgtsProvisions,
    },
    {
      key: `${prefix}.encargos-provisoes`,
      label: "Encargos patronais sobre provisões",
      value: block.patronalProvisions,
    },
    {
      key: `${prefix}.total`,
      label: "Custo total",
      value: block.total,
      emphasis: true,
    },
  ];
}

export function employerCostValues(computation: EmployerCostComputation): CalculationValue[] {
  const { monthly, annual, periodBlock, periodMode } = computation;

  const summary: CalculationValue[] = [
    {
      key: "resumo.mensal",
      label: "Custo mensal estimado",
      value: monthly.total,
      emphasis: true,
      hint: "Salário, encargos, benefícios e provisões de um mês completo.",
    },
    {
      key: "resumo.anual",
      label: "Custo anual estimado",
      value: annual.total,
      emphasis: true,
      hint: "12 meses completos com 13º, férias e 1/3.",
    },
  ];

  if (periodMode !== "monthly") {
    summary.push({
      key: "resumo.periodo",
      label: `Custo do período (${computation.period.label})`,
      value: periodBlock.total,
      emphasis: true,
      hint: `${formatDecimalMonths(computation.period.monthsFraction)} meses · ${computation.period.avos}/12 avos de 13º e férias.`,
    });
  }

  summary.push(
    {
      key: "resumo.direto-mensal",
      label: "Custo mensal direto (sem provisões)",
      value: monthly.directTotal,
    },
    {
      key: "resumo.media-mensal",
      label: "Média mensal do período",
      value: computation.averageMonthly,
      hint: "Custo total do período ÷ meses considerados.",
    },
    {
      key: "resumo.acima-salario",
      label: "Custo além do salário (mês)",
      value: monthly.aboveSalary,
    },
    {
      key: "resumo.percentual",
      label: "Encargos e custos sobre o salário",
      value: monthly.chargesRateOverSalary,
      kind: "percent",
    },
  );

  return [
    ...summary,
    ...blockValues("mensal", monthly),
    ...blockValues("anual", annual),
    ...blockValues("periodo", periodBlock),
    {
      key: "descontos.inss",
      label: "INSS do empregado",
      value: computation.employeeInss,
      sign: "negative",
      hint: "Descontado da remuneração do funcionário — não é custo adicional da empresa.",
    },
    {
      key: "descontos.irrf",
      label: "IRRF do empregado",
      value: computation.employeeIrrf,
      sign: "negative",
      hint: "Imposto retido do funcionário — não é custo adicional da empresa.",
    },
    {
      key: "descontos.salario-familia",
      label: "Salário-família / benefício pago",
      value: computation.salarioFamilia,
      hint: computation.salarioFamiliaReason,
    },
    {
      key: "descontos.liquido",
      label: "Líquido estimado do funcionário",
      value: computation.employeeNet,
      emphasis: true,
      hint: "Salário bruto − INSS − IRRF + salário-família. É o que o funcionário recebe.",
    },
  ];
}

function formatDecimalMonths(months: number): string {
  return months.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export function employerCostSteps(computation: EmployerCostComputation): CalculationStep[] {
  const { monthly, annual, periodBlock } = computation;
  const patronalRate = computation.cppRate + computation.ratRate + computation.terceirosRate;
  const provisionBase = monthly.thirteenth + monthly.vacation + monthly.vacationThird;

  return [
    {
      label: "Período considerado",
      expression: computation.period.label,
      note: `${formatDecimalMonths(computation.period.monthsFraction)} meses e ${computation.period.avos}/12 avos para 13º e férias.`,
    },
    { label: "Salário bruto mensal", value: monthly.salary },
    {
      label: "FGTS sobre o salário",
      expression: `${formatCurrency(monthly.salary)} × ${formatPercent(computation.fgtsRate, 0)}`,
      value: monthly.fgtsSalary,
      note: "Incidência de FGTS sobre a remuneração mensal.",
    },
    {
      label: "Encargos patronais sobre o salário",
      value: monthly.cpp + monthly.rat + monthly.terceiros,
      children: [
        {
          label: "CPP patronal",
          expression: `${formatCurrency(monthly.salary)} × ${formatPercent(computation.cppRate)}`,
          value: monthly.cpp,
          note:
            computation.cppRate === 0
              ? "Não aplicada: conforme a configuração informada, a contribuição patronal não é devida fora do DAS."
              : "Contribuição previdenciária patronal conforme percentual informado.",
        },
        {
          label: "RAT",
          expression: `${formatCurrency(monthly.salary)} × ${formatPercent(computation.ratRate)}`,
          value: monthly.rat,
        },
        {
          label: "Terceiros / outras entidades",
          expression: `${formatCurrency(monthly.salary)} × ${formatPercent(computation.terceirosRate)}`,
          value: monthly.terceiros,
        },
      ],
    },
    {
      label: "Provisões mensais",
      value: provisionBase,
      children: [
        {
          label: "13º salário",
          expression: `${formatCurrency(monthly.salary)} ÷ 12`,
          value: monthly.thirteenth,
        },
        {
          label: "Férias",
          expression: `${formatCurrency(monthly.salary)} ÷ 12`,
          value: monthly.vacation,
        },
        {
          label: "1/3 de férias",
          expression: `${formatCurrency(monthly.salary)} ÷ 12 ÷ 3`,
          value: monthly.vacationThird,
        },
      ],
      note: "Valores provisionados (estimativa), não um pagamento mensal adicional ao funcionário.",
    },
    {
      label: "Encargos sobre as provisões",
      value: monthly.fgtsProvisions + monthly.patronalProvisions,
      children: [
        {
          label: "FGTS sobre provisões",
          expression: `${formatCurrency(provisionBase)} × ${formatPercent(computation.fgtsRate, 0)}`,
          value: monthly.fgtsProvisions,
        },
        {
          label: "CPP + RAT + terceiros sobre provisões",
          expression: `${formatCurrency(provisionBase)} × ${formatPercent(patronalRate)}`,
          value: monthly.patronalProvisions,
        },
      ],
    },
    {
      label: "Custo mensal completo",
      expression: `${formatCurrency(monthly.directTotal)} + ${formatCurrency(monthly.provisionsTotal)}`,
      value: monthly.total,
    },
    {
      label: "Custo anual estimado",
      expression: `12 salários + 13º + férias + 1/3 + encargos + benefícios`,
      value: annual.total,
    },
    {
      label: "Custo do período",
      expression: `${formatDecimalMonths(computation.period.monthsFraction)} meses · ${computation.period.avos}/12 avos`,
      value: periodBlock.total,
    },
    {
      label: "Descontos do funcionário (não são custo da empresa)",
      children: [
        { label: "INSS do empregado", value: computation.employeeInss },
        { label: "IRRF do empregado", value: computation.employeeIrrf },
        {
          label: "Salário-família",
          value: computation.salarioFamilia,
          note: computation.salarioFamiliaReason,
        },
      ],
    },
  ];
}

/** Custo do funcionário para a empresa — estimativa de custo trabalhista. */
export const employerCostCalculator: Calculator<EmployerCostInput> = {
  id: "custo-funcionario",
  name: "Custo do funcionário",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const outcome = computeEmployerCost(input, referenceDate);
    if (!outcome.ok) return outcome.result;

    return {
      ok: true,
      values: employerCostValues(outcome.computation),
      steps: employerCostSteps(outcome.computation),
      appliedRules: outcome.computation.appliedRules,
      warnings: outcome.computation.warnings,
    };
  },
};
