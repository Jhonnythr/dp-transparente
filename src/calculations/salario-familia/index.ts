import { formatCurrency } from "@/lib/format";
import { fromCents, toCents } from "@/lib/money";

import { findRule, todayISO } from "../rules";
import type { LegalRule } from "../rules";
import type { CalculationStep } from "../types";

export interface SalarioFamiliaComputation {
  rule: LegalRule;
  /** Remuneração considerada para o teste do limite. */
  remuneration: number;
  limit: number;
  quota: number;
  dependents: number;
  eligible: boolean;
  amount: number;
  reason: string;
}

/**
 * Salário-família: quantidade de dependentes × cota da competência, desde que a
 * remuneração esteja dentro do limite vigente. Nenhum valor legal é fixado aqui.
 */
export function computeSalarioFamilia(
  remuneration: number,
  dependents: number,
  referenceDate: string = todayISO(),
): SalarioFamiliaComputation | null {
  const rule = findRule("salario-familia", referenceDate);
  const quota = rule?.referenceValues?.["cota"];
  const limit = rule?.limits?.["remuneracaoLimite"];
  if (!rule || quota === undefined || limit === undefined) return null;

  const count = Math.max(0, Math.trunc(dependents || 0));
  const remunerationCents = Math.max(0, toCents(remuneration));
  const withinLimit = remunerationCents <= toCents(limit);
  const eligible = count > 0 && withinLimit;

  const reason =
    count === 0
      ? "Nenhum dependente informado para salário-família."
      : withinLimit
        ? "Dependentes informados e remuneração dentro do limite da competência."
        : `A remuneração considerada (${formatCurrency(
            fromCents(remunerationCents),
          )}) supera o limite de ${formatCurrency(limit)} da competência.`;

  return {
    rule,
    remuneration: fromCents(remunerationCents),
    limit,
    quota,
    dependents: count,
    eligible,
    amount: eligible ? fromCents(toCents(quota) * count) : 0,
    reason,
  };
}

export function salarioFamiliaSteps(
  computation: SalarioFamiliaComputation,
): CalculationStep[] {
  const steps: CalculationStep[] = [
    { label: "Remuneração considerada", value: computation.remuneration },
    { label: "Limite da competência", value: computation.limit },
    { label: "Dependentes", expression: String(computation.dependents) },
    { label: "Cota por dependente", value: computation.quota },
  ];

  if (computation.eligible) {
    steps.push({
      label: "Cálculo",
      expression: `${computation.dependents} × ${formatCurrency(computation.quota)}`,
      value: computation.amount,
    });
  }

  steps.push({
    label: "Salário-família",
    value: computation.amount,
    note: computation.reason,
  });

  return steps;
}
