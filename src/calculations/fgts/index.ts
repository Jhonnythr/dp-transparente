import { formatCurrency, formatPercent } from "@/lib/format";
import { fromCents, multiplyCents, toCents } from "@/lib/money";

import { findRule, todayISO } from "../rules";
import type { LegalRule } from "../rules";
import type { CalculationResult, CalculationStep, Calculator } from "../types";
import { ruleReference } from "../inss";

export interface FgtsInput {
  /** Base de FGTS (rubricas com incidência). */
  base: number;
  referenceDate?: string;
}

export interface FgtsComputation {
  rule: LegalRule;
  base: number;
  rate: number;
  amount: number;
}

/** Depósito mensal do FGTS — encargo do empregador, não desconta do líquido. */
export function computeFgts(
  base: number,
  referenceDate: string = todayISO(),
): FgtsComputation | null {
  const rule = findRule("fgts", referenceDate);
  const rate = rule?.referenceValues?.["rate"];
  if (!rule || rate === undefined) return null;

  const baseCents = Math.max(0, toCents(base));

  return {
    rule,
    base: fromCents(baseCents),
    rate,
    amount: fromCents(multiplyCents(baseCents, rate)),
  };
}

export function fgtsSteps(computation: FgtsComputation): CalculationStep[] {
  return [
    {
      label: "Base de FGTS",
      value: computation.base,
      note: "Soma das rubricas configuradas com incidência de FGTS.",
    },
    {
      label: "Depósito do FGTS",
      expression: `${formatCurrency(computation.base)} × ${formatPercent(computation.rate, 0)}`,
      value: computation.amount,
      note: "Encargo do empregador: não é descontado do salário líquido do funcionário.",
    },
  ];
}

export const fgtsCalculator: Calculator<FgtsInput> = {
  id: "fgts",
  name: "FGTS",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const computation = computeFgts(input.base, input.referenceDate ?? referenceDate);
    if (!computation) {
      return {
        ok: false,
        reason: "missing-rule",
        message: "Não há regra de FGTS registrada para a competência informada.",
      };
    }

    return {
      ok: true,
      values: [
        { key: "base", label: "Base de FGTS", value: computation.base },
        { key: "fgts", label: "FGTS", value: computation.amount, emphasis: true },
      ],
      steps: fgtsSteps(computation),
      appliedRules: [ruleReference(computation.rule)],
    };
  },
};
