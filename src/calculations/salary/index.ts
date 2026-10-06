import { computeHourlyAmount, isHourlyRubric } from "../rubricas/hourly";
import { formatCurrency } from "@/lib/format";
import { fromCents, sumCents, toCents } from "@/lib/money";

import { absenceSteps, computeAbsence, type AbsenceParams } from "../ausencias";
import { computeFgts, fgtsSteps } from "../fgts";
import { computeInss, computeInssProLabore, inssSteps, ruleReference } from "../inss";
import { computeIrrf, irrfMethodLabel, irrfSteps } from "../irrf";
import { todayISO } from "../rules";
import { computeSalarioFamilia, salarioFamiliaSteps } from "../salario-familia";
import type {
  Calculator,
  CalculationResult,
  CalculationStep,
  CalculationValue,
} from "../types";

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
  /** Quantidade de horas (HH:MM) para rubricas calculadas por hora. */
  hours?: string;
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

/** Tipo de remuneração: empregado CLT ou pró-labore (contribuinte individual). */
export type PayrollRegime = "clt" | "pro-labore";

export const DEFAULT_REGIME: PayrollRegime = "clt";

export interface PayrollInput {
  baseSalary: number;
  /** Dependentes para dedução do IRRF. */
  dependents: number;
  /** Dependentes para salário-família (independente do IRRF). */
  familyDependents?: number;
  /** Jornada mensal em horas (220, 200, 180 ou outro). */
  monthlyHours?: number;
  /** Tipo de remuneração (padrão: CLT). */
  regime?: PayrollRegime;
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
  regime?: PayrollRegime;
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
    ...input.earnings.map((item) => {
      if (!isHourlyRubric(item.rubricId) || item.hours === undefined) return item;
      const amount = computeHourlyAmount(
        item.rubricId!,
        item.hours,
        input.baseSalary,
        input.monthlyHours ?? DEFAULT_MONTHLY_HOURS,
      );
      return amount === null
        ? { ...item, amount: 0 }
        : { ...item, amount, description: `${item.description} (${item.hours} h)` };
    }),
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

    const regime = input.regime ?? DEFAULT_REGIME;
    const proLabore = regime === "pro-labore";

    // INSS: progressivo (CLT) ou 11% do contribuinte individual (pró-labore).
    const inss = proLabore
      ? computeInssProLabore(fromCents(inssBaseCents), reference)
      : computeInss(fromCents(inssBaseCents), reference);
    // FGTS não se aplica ao pró-labore (não é remuneração de empregado).
    const fgts = proLabore ? null : computeFgts(fromCents(fgtsBaseCents), reference);
    if (!inss || (!proLabore && !fgts)) {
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
    // Não se aplica ao pró-labore (benefício de empregado/avulso).
    const familyDependents = proLabore ? 0 : (input.familyDependents ?? 0);
    const family = proLabore
      ? null
      : computeSalarioFamilia(fromCents(inssBaseCents), familyDependents, reference);
    if (!proLabore && !family) {
      return {
        ok: false,
        reason: "missing-rule",
        message: "Não há tabela de salário-família registrada para a competência informada.",
      };
    }

    const familyCents = toCents(family?.amount ?? 0);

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

    const fgtsValues: CalculationValue[] = fgts
      ? [
          { key: "fgts-base", label: "Base de FGTS", value: fgts.base },
          {
            key: "fgts",
            label: "FGTS (encargo da empresa)",
            value: fgts.amount,
            hint: "Não é descontado do funcionário.",
          },
        ]
      : [];

    return {
      ok: true,
      values: [
        {

          key: "taxable-gross",
          label: proLabore ? "Pró-labore bruto" : "Remuneração tributável",
          value: fromCents(taxableGrossCents),
          sign: "positive",
        },
        ...(family && (familyDependents > 0 || familyCents > 0)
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
        {
          key: "inss-base",
          label: proLabore ? "Base previdenciária" : "Base de INSS",
          value: inss.base,
        },
        {
          key: "inss",
          label: proLabore ? "INSS do sócio (11%)" : "INSS do empregado",
          value: inss.total,
          sign: "negative",
        },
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
        ...(fgts
          ? [
              { key: "fgts-base", label: "Base de FGTS", value: fgts.base },
              {
                key: "fgts",
                label: "FGTS (encargo da empresa)",
                value: fgts.amount,
                hint: "Não é descontado do funcionário.",
              },
            ]
          : []),
        {
          key: "net",
          label: proLabore ? "Pró-labore líquido" : "Salário líquido",
          value: fromCents(netCents),
          emphasis: true,
        },
      ],
      steps: [
        {
          label: "Tipo de remuneração",
          expression: proLabore
            ? "Pró-labore — contribuinte individual que presta serviço à empresa (sem FGTS e sem salário-família)"
            : "Funcionário CLT",
        },
        {
          label: "Proventos",
          value: fromCents(grossCents),
          children: [
            ...earnings.map((item) => ({
              label: item.description || "Rubrica",
              value: item.amount,
            })),
            ...(family && familyCents > 0
              ? [{ label: "Salário-família", value: family.amount }]
              : []),
          ],
        },
        {
          label: "Incidências das rubricas",
          note: "As incidências vêm da biblioteca de rubricas; no modo avançado podem ser ajustadas manualmente.",
          children: earnings.map((item) => ({
            label: item.description || "Rubrica",
            expression: proLabore
              ? `INSS: ${item.inss ? "sim" : "não"} · IRRF: ${item.irrf ? "sim" : "não"}`
              : `INSS: ${item.inss ? "sim" : "não"} · IRRF: ${
                  item.irrf ? "sim" : "não"
                } · FGTS: ${item.fgts ? "sim" : "não"}`,
            ...(item.overridden ? { note: "Incidências ajustadas manualmente." } : {}),
          })),
        },
        { label: "INSS", children: inssSteps(inss) },
        { label: "IRRF", children: irrfSteps(irrf) },
        ...(fgts ? [{ label: "FGTS", children: fgtsSteps(fgts) }] : []),
        ...(family ? [{ label: "Salário-família", children: salarioFamiliaSteps(family) }] : []),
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
          label: proLabore ? "Total de descontos do sócio" : "Total de descontos do funcionário",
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
          label: proLabore ? "Pró-labore líquido" : "Salário líquido",
          expression: `${formatCurrency(fromCents(grossCents))} − ${formatCurrency(
            fromCents(totalDiscountsCents),
          )}`,
          value: fromCents(netCents),
          note: proLabore
            ? "O pró-labore não gera FGTS de empregado; eventuais encargos patronais do sócio não fazem parte deste cálculo."
            : "O FGTS é encargo do empregador e não integra os descontos do funcionário.",
        },
      ],
      appliedRules: [
        ruleReference(inss.rule),
        ruleReference(irrf.rule),
        ...(fgts ? [ruleReference(fgts.rule)] : []),
        ...(family ? [ruleReference(family.rule)] : []),
      ],
      warnings: [
        ...(inss.cappedByCeiling
          ? ["A base do INSS foi limitada ao teto previdenciário vigente."]
          : []),
        ...(inss.floorApplied
          ? ["A base previdenciária foi elevada ao limite mínimo do salário de contribuição."]
          : []),
        ...(netCents < 0 ? ["Os descontos informados superam os proventos."] : []),
        ...(family && familyDependents > 0 && !family.eligible ? [family.reason] : []),
        `Método de IRRF aplicado: ${irrfMethodLabel(irrf.method)}.`,
      ],

    };
  },
};

/**
 * Cálculo reverso (líquido → bruto).
 *
 * Não há inversão algébrica: INSS e IRRF têm faixas progressivas, tetos,
 * deduções e arredondamentos. O algoritmo usa busca binária em centavos
 * inteiros sobre o MESMO motor da folha (`payrollCalculator`), garantindo
 * resultados idênticos entre as duas calculadoras. As tabelas legais e a
 * biblioteca de rubricas são carregadas uma única vez (módulos em memória),
 * então cada iteração é apenas aritmética local.
 */
export const netToGrossCalculator: Calculator<NetToGrossInput> = {
  id: "liquido-para-bruto",
  name: "Salário líquido → bruto",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const reference = input.referenceDate ?? referenceDate ?? todayISO();
    const targetCents = toCents(input.netSalary);

    if (targetCents <= 0) {
      return {
        ok: false,
        reason: "invalid-input",
        message: "Informe o salário líquido desejado para calcular o bruto.",
        fieldErrors: { netSalary: "Obrigatório e maior que zero." },
      };
    }

    const payrollFor = (baseCents: number) =>
      payrollCalculator.calculate(
        {
          baseSalary: fromCents(baseCents),
          dependents: input.dependents,
          ...(input.familyDependents !== undefined
            ? { familyDependents: input.familyDependents }
            : {}),
          ...(input.monthlyHours !== undefined ? { monthlyHours: input.monthlyHours } : {}),
          regime: input.regime ?? DEFAULT_REGIME,

          earnings: input.earnings,
          discounts: input.discounts,
          referenceDate: reference,
        },
        reference,
      );

    const netOf = (result: CalculationResult): number | null => {
      if (!result.ok) return null;
      const net = result.values.find((value) => value.key === "net");
      return net ? toCents(net.value) : null;
    };

    // Limite superior: dobra até que o líquido alcance o alvo.
    let high = Math.max(targetCents, 100_00);
    let iterations = 0;
    for (let i = 0; i < 40; i += 1) {
      const probe = payrollFor(high);
      if (!probe.ok) return probe;
      const net = netOf(probe);
      iterations += 1;
      if (net !== null && net >= targetCents) break;
      high *= 2;
    }

    let low = 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const probe = payrollFor(middle);
      if (!probe.ok) return probe;
      const net = netOf(probe);
      iterations += 1;
      if (net !== null && net >= targetCents) high = middle;
      else low = middle + 1;
    }

    // Compara o candidato com o centavo anterior e escolhe o mais próximo.
    let bestBase = low;
    let bestResult = payrollFor(low);
    if (!bestResult.ok) return bestResult;
    let bestNet = netOf(bestResult) ?? 0;

    if (low > 1) {
      const previous = payrollFor(low - 1);
      if (previous.ok) {
        const previousNet = netOf(previous) ?? 0;
        if (Math.abs(previousNet - targetCents) < Math.abs(bestNet - targetCents)) {
          bestBase = low - 1;
          bestResult = previous;
          bestNet = previousNet;
        }
      }
      iterations += 1;
    }

    const differenceCents = bestNet - targetCents;
    const grossValue = bestResult.values.find((value) => value.key === "gross");

    return {
      ok: true,
      values: [
        {
          key: "base-salary",
          label: "Salário base necessário",
          value: fromCents(bestBase),
          emphasis: true,
          hint: "Valor do salário contratual que produz o líquido desejado.",
        },
        ...(grossValue
          ? [
              {
                key: "gross-found",
                label: "Total de proventos (bruto)",
                value: grossValue.value,
                sign: "positive" as const,
              },
            ]
          : []),
        { key: "net-target", label: "Líquido desejado", value: fromCents(targetCents) },
        { key: "net-found", label: "Líquido encontrado", value: fromCents(bestNet) },
        {
          key: "net-difference",
          label: "Diferença",
          value: fromCents(differenceCents),
          ...(differenceCents === 0 ? {} : { sign: "negative" as const }),
        },
        ...bestResult.values.filter((value) =>
          ["inss", "irrf", "fgts", "other-discounts", "total-discounts"].includes(value.key),
        ),
      ],
      steps: [
        {
          label: "Busca do salário bruto",
          expression: `Busca binária em centavos sobre o motor da folha (${iterations} iterações)`,
          value: fromCents(bestBase),
          note: "Cada tentativa de salário base é submetida ao mesmo cálculo de INSS, IRRF, FGTS, salário-família, rubricas e faltas usado na calculadora de folha, até o líquido coincidir com o desejado na casa dos centavos.",
          children: [
            { label: "Líquido desejado", value: fromCents(targetCents) },
            { label: "Líquido obtido com o bruto encontrado", value: fromCents(bestNet) },
            { label: "Diferença", value: fromCents(differenceCents) },
          ],
        },
        ...bestResult.steps,
      ],
      appliedRules: bestResult.appliedRules,
      warnings: [
        ...(bestResult.warnings ?? []),
        ...(differenceCents === 0
          ? ["O bruto encontrado reproduz exatamente o líquido desejado."]
          : Math.abs(differenceCents) <= 1
            ? [
                "Há uma diferença de R$ 0,01 causada exclusivamente pelos arredondamentos legais de INSS e IRRF: não existe salário bruto que produza o líquido informado com exatidão.",
              ]
            : [
                `O líquido mais próximo possível difere em ${formatCurrency(
                  fromCents(differenceCents),
                )} por causa dos arredondamentos e faixas progressivas.`,
              ]),
      ],
    };
  },
};

