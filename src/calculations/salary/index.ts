import { formatCurrency } from "@/lib/format";
import { fromCents, sumCents, toCents } from "@/lib/money";

import { absenceSteps, computeAbsence, type AbsenceParams } from "../ausencias";
import { computeFgts, fgtsSteps } from "../fgts";
import { computeInss, inssSteps, ruleReference } from "../inss";
import { computeIrrf, irrfMethodLabel, irrfSteps } from "../irrf";
import { todayISO } from "../rules";
import { computeSalarioFamilia, salarioFamiliaSteps } from "../salario-familia";
import { notImplemented, type Calculator, type CalculationResult, type CalculationStep } from "../types";

/** Rubrica de provento configurável pelo usuário. */
export interface EarningItem {
  id: string;
  description: string;
  amount: number;
  inss: boolean;
  irrf: boolean;
  fgts: boolean;
  /** Rubrica da biblioteca que originou o item (quando houver). */
  rubricId?: string;
  /** Incidências ajustadas manualmente no modo avançado. */
  overridden?: boolean;
}

/** Desconto configurável pelo usuário. */
export interface DiscountItem {
  id: string;
  description: string;
  amount: number;
  /** Dedutível da base de cálculo do IRRF. */
  irrfDeductible: boolean;
  rubricId?: string;
  /** Quando presente, o valor é calculado automaticamente (falta + DSR). */
  absence?: AbsenceParams;
  overridden?: boolean;
}

export interface PayrollInput {
  baseSalary: number;
  /** Dependentes para dedução do IRRF. */
  dependents: number;
  /** Dependentes para salário-família (independente do IRRF). */
  familyDependents?: number;
  /** Jornada mensal em horas (220, 200, 180 ou outro). */
  monthlyHours?: number;
  earnings: EarningItem[];
  discounts: DiscountItem[];
  referenceDate?: string;
}

/** Entrada do cálculo reverso (salário líquido -> bruto). */
export interface NetToGrossInput {
  /** Líquido desejado. */
  netSalary: number;
  dependents: number;
  familyDependents?: number;
  monthlyHours?: number;
  earnings: EarningItem[];
  discounts: DiscountItem[];
  referenceDate?: string;
}


export const BASE_SALARY_EARNING_ID = "salario-base";
export const DEFAULT_MONTHLY_HOURS = 220;

/** Monta a lista completa de rubricas: salário base + rubricas adicionais. */
export function allEarnings(input: PayrollInput): EarningItem[] {
  return [
    {
      id: BASE_SALARY_EARNING_ID,
      description: "Salário base",
      amount: input.baseSalary,
      inss: true,
      irrf: true,
      fgts: true,
      rubricId: BASE_SALARY_EARNING_ID,
    },
    ...input.earnings,
  ];
}

interface ResolvedDiscount {
  id: string;
  description: string;
  amount: number;
  irrfDeductible: boolean;
  /** Passos detalhados quando o valor é calculado automaticamente. */
  steps?: CalculationStep[];
  automatic: boolean;
}

export const payrollCalculator: Calculator<PayrollInput> = {
  id: "folha",
  name: "Folha de pagamento",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const reference = input.referenceDate ?? referenceDate ?? todayISO();
    const monthlyHours = input.monthlyHours ?? DEFAULT_MONTHLY_HOURS;
    const earnings = allEarnings(input).filter((item) => toCents(item.amount) > 0);

    if (toCents(input.baseSalary) <= 0) {
      return {
        ok: false,
        reason: "invalid-input",
        message: "Informe o salário base para calcular a folha.",
        fieldErrors: { baseSalary: "Obrigatório e maior que zero." },
      };
    }

    const taxableGrossCents = sumCents(earnings.map((item) => toCents(item.amount)));
    const inssBaseCents = sumCents(
      earnings.filter((item) => item.inss).map((item) => toCents(item.amount)),
    );
    const irrfEarningsCents = sumCents(
      earnings.filter((item) => item.irrf).map((item) => toCents(item.amount)),
    );
    const fgtsBaseCents = sumCents(
      earnings.filter((item) => item.fgts).map((item) => toCents(item.amount)),
    );

    // Descontos: manuais e automáticos (falta + DSR como rubricas separadas).
    const resolvedDiscounts: ResolvedDiscount[] = [];
    for (const item of input.discounts) {
      if (item.absence) {
        const absence = computeAbsence(
          {
            ...item.absence,
            remuneration: fromCents(taxableGrossCents),
            monthlyHours,
          },
          reference,
        );
        if (!absence) {
          return {
            ok: false,
            reason: "missing-rule",
            message:
              "Não há parâmetros de folha registrados para a competência informada (divisores de falta e DSR).",
          };
        }
        if (absence.absenceAmount > 0) {
          resolvedDiscounts.push({
            id: item.id,
            description: item.description || "Falta",
            amount: absence.absenceAmount,
            irrfDeductible: false,
            steps: absenceSteps(absence),
            automatic: true,
          });
        }
        if (absence.dsrAmount > 0) {
          resolvedDiscounts.push({
            id: `${item.id}-dsr`,
            description: "DSR sobre falta",
            amount: absence.dsrAmount,
            irrfDeductible: false,
            automatic: true,
          });
        }
        continue;
      }

      if (toCents(item.amount) > 0) {
        resolvedDiscounts.push({
          id: item.id,
          description: item.description || "Desconto",
          amount: item.amount,
          irrfDeductible: item.irrfDeductible,
          automatic: false,
        });
      }
    }

    const otherDiscountsCents = sumCents(resolvedDiscounts.map((item) => toCents(item.amount)));
    const irrfDeductibleCents = sumCents(
      resolvedDiscounts.filter((item) => item.irrfDeductible).map((item) => toCents(item.amount)),
    );

    const inss = computeInss(fromCents(inssBaseCents), reference);
    const fgts = computeFgts(fromCents(fgtsBaseCents), reference);
    if (!inss || !fgts) {
      return {
        ok: false,
        reason: "missing-rule",
        message: "Não há tabelas legais registradas para a competência informada.",
      };
    }

    const irrf = computeIrrf(
      {
        taxableEarnings: fromCents(irrfEarningsCents),
        inss: inss.total,
        dependents: input.dependents,
        otherLegalDeductions: fromCents(irrfDeductibleCents),
      },
      reference,
    );
    if (!irrf) {
      return {
        ok: false,
        reason: "missing-rule",
        message: "Não há tabela de IRRF registrada para a competência informada.",
      };
    }

    // Salário-família: provento separado, sem incidência de INSS/IRRF/FGTS.
    const familyDependents = input.familyDependents ?? 0;
    const family = computeSalarioFamilia(
      fromCents(inssBaseCents),
      familyDependents,
      reference,
    );
    if (!family) {
      return {
        ok: false,
        reason: "missing-rule",
        message: "Não há tabela de salário-família registrada para a competência informada.",
      };
    }

    const familyCents = toCents(family.amount);
    const grossCents = taxableGrossCents + familyCents;
    const totalDiscountsCents = toCents(inss.total) + toCents(irrf.tax) + otherDiscountsCents;
    const netCents = grossCents - totalDiscountsCents;

    const absenceSections = input.discounts
      .filter((item) => item.absence)
      .map((item, index) => {
        const steps = resolvedDiscounts.find((each) => each.id === item.id)?.steps;
        return {
          label: `Falta e DSR${input.discounts.filter((each) => each.absence).length > 1 ? ` (${index + 1})` : ""}`,
          ...(steps ? { children: steps } : {}),
        };
      });

    const manualDiscounts = resolvedDiscounts.filter((item) => !item.automatic);

    return {
      ok: true,
      values: [
        {
          key: "taxable-gross",
          label: "Remuneração tributável",
          value: fromCents(taxableGrossCents),
          sign: "positive",
        },
        ...(familyDependents > 0 || familyCents > 0
          ? [
              {
                key: "salario-familia",
                label: "Salário-família",
                value: family.amount,
                sign: "positive" as const,
                hint: "Provento separado, sem incidência de INSS, IRRF e FGTS.",
              },
            ]
          : []),
        { key: "gross", label: "Total de proventos", value: fromCents(grossCents), sign: "positive" },
        { key: "inss-base", label: "Base de INSS", value: inss.base },
        { key: "inss", label: "INSS do empregado", value: inss.total, sign: "negative" },
        { key: "irrf-base", label: "Base de IRRF", value: irrf.base },
        { key: "irrf", label: "IRRF", value: irrf.tax, sign: "negative" },
        {
          key: "other-discounts",
          label: "Outros descontos",
          value: fromCents(otherDiscountsCents),
          sign: "negative",
        },
        {
          key: "total-discounts",
          label: "Total de descontos",
          value: fromCents(totalDiscountsCents),
          sign: "negative",
        },
        { key: "fgts-base", label: "Base de FGTS", value: fgts.base },
        {
          key: "fgts",
          label: "FGTS (encargo da empresa)",
          value: fgts.amount,
          hint: "Não é descontado do funcionário.",
        },
        {
          key: "net",
          label: "Salário líquido",
          value: fromCents(netCents),
          emphasis: true,
        },
      ],
      steps: [
        {
          label: "Proventos",
          value: fromCents(grossCents),
          children: [
            ...earnings.map((item) => ({
              label: item.description || "Rubrica",
              value: item.amount,
            })),
            ...(familyCents > 0
              ? [{ label: "Salário-família", value: family.amount }]
              : []),
          ],
        },
        {
          label: "Incidências das rubricas",
          note: "As incidências vêm da biblioteca de rubricas; no modo avançado podem ser ajustadas manualmente.",
          children: earnings.map((item) => ({
            label: item.description || "Rubrica",
            expression: `INSS: ${item.inss ? "sim" : "não"} · IRRF: ${
              item.irrf ? "sim" : "não"
            } · FGTS: ${item.fgts ? "sim" : "não"}`,
            ...(item.overridden ? { note: "Incidências ajustadas manualmente." } : {}),
          })),
        },
        { label: "INSS", children: inssSteps(inss) },
        { label: "IRRF", children: irrfSteps(irrf) },
        { label: "FGTS", children: fgtsSteps(fgts) },
        { label: "Salário-família", children: salarioFamiliaSteps(family) },
        ...absenceSections,
        {
          label: "Outros descontos",
          value: fromCents(sumCents(manualDiscounts.map((item) => toCents(item.amount)))),
          children: manualDiscounts.length
            ? manualDiscounts.map((item) => ({
                label: item.description,
                value: item.amount,
                note: item.irrfDeductible
                  ? "Dedutível da base do IRRF."
                  : "Não reduz a base do IRRF.",
              }))
            : [{ label: "Nenhum desconto manual informado.", value: 0 }],
        },
        {
          label: "Total de descontos do funcionário",
          expression: "INSS + IRRF + demais descontos",
          value: fromCents(totalDiscountsCents),
          children: [
            { label: "INSS", value: inss.total },
            { label: "IRRF", value: irrf.tax },
            ...resolvedDiscounts.map((item) => ({
              label: item.description,
              value: item.amount,
              ...(item.automatic ? { note: "Valor calculado automaticamente." } : {}),
            })),
          ],
        },
        {
          label: "Salário líquido",
          expression: `${formatCurrency(fromCents(grossCents))} − ${formatCurrency(
            fromCents(totalDiscountsCents),
          )}`,
          value: fromCents(netCents),
          note: "O FGTS é encargo do empregador e não integra os descontos do funcionário.",
        },
      ],
      appliedRules: [
        ruleReference(inss.rule),
        ruleReference(irrf.rule),
        ruleReference(fgts.rule),
        ruleReference(family.rule),
      ],
      warnings: [
        ...(inss.cappedByCeiling
          ? ["A base do INSS foi limitada ao teto previdenciário vigente."]
          : []),
        ...(netCents < 0 ? ["Os descontos informados superam os proventos."] : []),
        ...(familyDependents > 0 && !family.eligible ? [family.reason] : []),
        `Método de IRRF aplicado: ${irrfMethodLabel(irrf.method)}.`,
      ],
    };
  },
};

/** Cálculo reverso — será implementado em uma etapa posterior. */
export const netToGrossCalculator: Calculator<NetToGrossInput> = {
  id: "liquido-para-bruto",
  name: "Salário líquido → bruto",
  status: "in-development",
  calculate: (): CalculationResult => notImplemented(),
};
