import { clampCents, fromCents, multiplyCents, sumCents, toCents } from "@/lib/money";

import { findRule, todayISO } from "../rules";
import type { LegalRule } from "../rules";
import type {
  AppliedRuleReference,
  CalculationResult,
  CalculationStep,
  Calculator,
} from "../types";
import { formatCurrency, formatPercent } from "@/lib/format";

export interface InssInput {
  /** Base de cálculo do INSS (soma das rubricas com incidência). */
  base: number;
  referenceDate?: string;
}

export interface InssBracketDetail {
  label: string;
  from: number;
  upTo: number | null;
  rate: number;
  /** Parcela da base tributada nesta faixa. */
  portion: number;
  amount: number;
  used: boolean;
}

export interface InssComputation {
  rule: LegalRule;
  /** Regime previdenciário aplicado. */
  regime: "clt" | "pro-labore";
  /** Base informada, antes do teto. */
  incidence: number;
  /** Base efetivamente utilizada (limitada ao teto). */
  base: number;
  ceiling: number;
  cappedByCeiling: boolean;
  /** Base elevada ao limite mínimo do salário de contribuição. */
  floorApplied?: boolean;
  floor?: number;
  brackets: InssBracketDetail[];
  total: number;
  effectiveRate: number;
}


export function ruleReference(rule: LegalRule): AppliedRuleReference {
  return {
    ruleId: rule.id,
    name: rule.name,
    effectiveFrom: rule.effectiveFrom,
    effectiveTo: rule.effectiveTo,
    ...(rule.source ? { source: rule.source } : {}),
  };
}

/** Cálculo progressivo do INSS do empregado, faixa por faixa. */
export function computeInss(
  incidence: number,
  referenceDate: string = todayISO(),
): InssComputation | null {
  const rule = findRule("inss", referenceDate);
  if (!rule?.brackets?.length) return null;

  const ceilingCents = toCents(rule.limits?.["teto"] ?? Number.POSITIVE_INFINITY);
  const incidenceCents = Math.max(0, toCents(incidence));
  const baseCents = Math.min(incidenceCents, ceilingCents);

  const brackets: InssBracketDetail[] = [];
  let previousCents = 0;

  for (const bracket of rule.brackets) {
    const ceiling = bracket.upTo === null ? ceilingCents : toCents(bracket.upTo);
    const portionCents = clampCents(baseCents - previousCents, 0, ceiling - previousCents);
    const amountCents = multiplyCents(portionCents, bracket.rate);

    brackets.push({
      label: bracket.label ?? `Até ${formatCurrency(fromCents(ceiling))}`,
      from: fromCents(previousCents),
      upTo: bracket.upTo,
      rate: bracket.rate,
      portion: fromCents(portionCents),
      amount: fromCents(amountCents),
      used: portionCents > 0,
    });

    previousCents = ceiling;
  }

  const totalCents = sumCents(brackets.map((bracket) => toCents(bracket.amount)));

  return {
    rule,
    regime: "clt",
    incidence: fromCents(incidenceCents),
    base: fromCents(baseCents),
    ceiling: fromCents(ceilingCents),
    cappedByCeiling: incidenceCents > ceilingCents,
    brackets,
    total: fromCents(totalCents),
    effectiveRate: baseCents > 0 ? totalCents / baseCents : 0,
  };
}

/**
 * INSS do PRÓ-LABORE — contribuinte individual que presta serviço à empresa.
 *
 * Alíquota de desconto de 11% (art. 4º da Lei 10.666/2003) aplicada sobre o
 * salário de contribuição, respeitando o limite mínimo (salário mínimo) e o
 * teto previdenciário da competência. Alíquota, teto e piso vêm da camada de
 * regras legais — nada é fixado aqui.
 */
export function computeInssProLabore(
  incidence: number,
  referenceDate: string = todayISO(),
): InssComputation | null {
  const rule = findRule("inss", referenceDate);
  if (!rule) return null;

  const rate = rule.referenceValues?.["aliquotaContribuinteIndividual"];
  const ceiling = rule.limits?.["teto"];
  if (rate === undefined || ceiling === undefined) return null;

  const floorCents = toCents(rule.limits?.["salarioMinimo"] ?? 0);
  const ceilingCents = toCents(ceiling);
  const incidenceCents = Math.max(0, toCents(incidence));

  let baseCents = Math.min(incidenceCents, ceilingCents);
  const floorApplied = incidenceCents > 0 && baseCents < floorCents;
  if (floorApplied) baseCents = floorCents;

  const amountCents = multiplyCents(baseCents, rate);

  return {
    rule,
    regime: "pro-labore",
    incidence: fromCents(incidenceCents),
    base: fromCents(baseCents),
    ceiling: fromCents(ceilingCents),
    cappedByCeiling: incidenceCents > ceilingCents,
    floorApplied,
    floor: fromCents(floorCents),
    brackets: [
      {
        label: "Contribuinte individual (pró-labore)",
        from: 0,
        upTo: ceiling,
        rate,
        portion: fromCents(baseCents),
        amount: fromCents(amountCents),
        used: baseCents > 0,
      },
    ],
    total: fromCents(amountCents),
    effectiveRate: baseCents > 0 ? amountCents / baseCents : 0,
  };
}


/** Passos da memória de cálculo do INSS. */
export function inssSteps(computation: InssComputation): CalculationStep[] {
  const proLabore = computation.regime === "pro-labore";

  const steps: CalculationStep[] = [
    ...(proLabore
      ? [
          {
            label: "Tipo de remuneração",
            expression: "Pró-labore (contribuinte individual que presta serviço à empresa)",
          },
        ]
      : []),
    {
      label: proLabore ? "Base previdenciária" : "Base de contribuição do INSS",
      value: computation.base,
      ...(computation.cappedByCeiling
        ? {
            expression: `${formatCurrency(computation.incidence)} limitado ao teto`,
            note: `A remuneração ultrapassou o teto previdenciário de ${formatCurrency(
              computation.ceiling,
            )}; a base foi limitada ao teto.`,
          }
        : computation.floorApplied
          ? {
              expression: `${formatCurrency(computation.incidence)} elevado ao limite mínimo`,
              note: `A base foi elevada ao limite mínimo do salário de contribuição (${formatCurrency(
                computation.floor ?? 0,
              )}).`,
            }
          : {}),
    },
  ];

  steps.push({
    label: proLabore ? "Aplicação da alíquota" : "Cálculo progressivo por faixa",
    children: computation.brackets.map((bracket) => ({
      label: bracket.label,
      expression: bracket.used
        ? `${formatCurrency(bracket.portion)} × ${formatPercent(bracket.rate, 1)}`
        : "faixa não utilizada",
      ...(bracket.used ? { value: bracket.amount } : {}),
      note: proLabore
        ? `Alíquota de ${formatPercent(bracket.rate, 1)} limitada ao teto de ${formatCurrency(
            computation.ceiling,
          )}.`
        : `Faixa de ${formatCurrency(bracket.from)} até ${
            bracket.upTo === null
              ? formatCurrency(computation.ceiling)
              : formatCurrency(bracket.upTo)
          }`,
    })),
  });


  steps.push({
    label: "INSS total",
    expression: computation.brackets
      .filter((bracket) => bracket.used)
      .map((bracket) => formatCurrency(bracket.amount))
      .join(" + "),
    value: computation.total,
    note: `Alíquota efetiva de ${formatPercent(computation.effectiveRate)}.`,
  });

  return steps;
}

export const inssCalculator: Calculator<InssInput> = {
  id: "inss",
  name: "INSS",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const computation = computeInss(input.base, input.referenceDate ?? referenceDate);
    if (!computation) {
      return {
        ok: false,
        reason: "missing-rule",
        message: "Não há tabela de INSS registrada para a competência informada.",
      };
    }

    return {
      ok: true,
      values: [
        { key: "base", label: "Base de INSS", value: computation.base },
        {
          key: "inss",
          label: "INSS do empregado",
          value: computation.total,
          sign: "negative",
          emphasis: true,
        },
      ],
      steps: inssSteps(computation),
      appliedRules: [ruleReference(computation.rule)],
    };
  },
};
