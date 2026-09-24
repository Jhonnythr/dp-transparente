import { formatCurrency, formatPercent } from "@/lib/format";
import { fromCents, multiplyCents, toCents } from "@/lib/money";

import { findRule, todayISO } from "../rules";
import type { LegalRule, RuleBracket } from "../rules";
import type { CalculationResult, CalculationStep, Calculator } from "../types";
import { ruleReference } from "../inss";

export interface IrrfInput {
  /** Rendimentos tributáveis sujeitos à incidência mensal. */
  taxableEarnings: number;
  /** INSS descontado do empregado (dedução legal). */
  inss: number;
  dependents: number;
  /** Outras deduções legais (pensão alimentícia, previdência privada...). */
  otherLegalDeductions?: number;
  /**
   * Permite o desconto simplificado (padrão: true). O 13º salário, por ter
   * tributação exclusiva, usa apenas as deduções legais.
   */
  allowSimplified?: boolean;
  referenceDate?: string;
}

export type IrrfMethod = "legal" | "simplified";

export interface IrrfComputation {
  rule: LegalRule;
  taxableEarnings: number;
  inss: number;
  dependents: number;
  dependentDeduction: number;
  otherLegalDeductions: number;
  legalDeductionsTotal: number;
  simplifiedDiscount: number;
  method: IrrfMethod;
  base: number;
  bracket: RuleBracket;
  rate: number;
  bracketDeduction: number;
  taxBeforeReduction: number;
  reduction: number;
  tax: number;
}

function selectBracket(brackets: RuleBracket[], baseCents: number): RuleBracket {
  for (const bracket of brackets) {
    if (bracket.upTo === null || baseCents <= toCents(bracket.upTo)) return bracket;
  }
  return brackets[brackets.length - 1]!;
}

/**
 * IRRF mensal: tabela progressiva com parcela a deduzir, escolha automática
 * entre deduções legais e desconto simplificado e redução mensal de 2026.
 */
export function computeIrrf(
  input: IrrfInput,
  referenceDate: string = todayISO(),
): IrrfComputation | null {
  const rule = findRule("irrf", input.referenceDate ?? referenceDate);
  if (!rule?.brackets?.length) return null;

  const values = rule.referenceValues ?? {};
  const dependentUnit = values["dependentDeduction"] ?? 0;
  const simplifiedDiscount = values["simplifiedDiscount"] ?? 0;

  const earningsCents = Math.max(0, toCents(input.taxableEarnings));
  const inssCents = Math.max(0, toCents(input.inss));
  const dependents = Math.max(0, Math.trunc(input.dependents || 0));
  const dependentCents = toCents(dependentUnit) * dependents;
  const otherCents = Math.max(0, toCents(input.otherLegalDeductions ?? 0));

  const legalTotalCents = inssCents + dependentCents + otherCents;
  const simplifiedCents = toCents(simplifiedDiscount);

  // A opção mais vantajosa é a que produz a menor base de cálculo.
  const useSimplified = input.allowSimplified !== false && simplifiedCents > legalTotalCents;
  const deductionCents = useSimplified ? simplifiedCents : legalTotalCents;
  const baseCents = Math.max(0, earningsCents - deductionCents);

  const bracket = selectBracket(rule.brackets, baseCents);
  const bracketDeductionCents = toCents(bracket.deduction ?? 0);
  const taxBeforeCents = Math.max(
    0,
    multiplyCents(baseCents, bracket.rate) - bracketDeductionCents,
  );

  // Redução mensal de 2026 (Lei 15.270/2025) sobre os rendimentos tributáveis.
  const fullLimitCents = toCents(values["reductionFullIncomeLimit"] ?? 0);
  const fullAmountCents = toCents(values["reductionFullAmount"] ?? 0);
  const upperLimitCents = toCents(values["reductionUpperIncomeLimit"] ?? 0);
  const linearBase = values["reductionLinearBase"] ?? 0;
  const linearFactor = values["reductionLinearFactor"] ?? 0;

  let reductionCents = 0;
  if (earningsCents <= fullLimitCents) {
    reductionCents = Math.min(fullAmountCents, taxBeforeCents);
  } else if (earningsCents < upperLimitCents) {
    const raw = toCents(linearBase - linearFactor * fromCents(earningsCents));
    reductionCents = Math.min(Math.max(raw, 0), taxBeforeCents);
  }

  const taxCents = Math.max(0, taxBeforeCents - reductionCents);

  return {
    rule,
    taxableEarnings: fromCents(earningsCents),
    inss: fromCents(inssCents),
    dependents,
    dependentDeduction: fromCents(dependentCents),
    otherLegalDeductions: fromCents(otherCents),
    legalDeductionsTotal: fromCents(legalTotalCents),
    simplifiedDiscount: fromCents(simplifiedCents),
    method: useSimplified ? "simplified" : "legal",
    base: fromCents(baseCents),
    bracket,
    rate: bracket.rate,
    bracketDeduction: fromCents(bracketDeductionCents),
    taxBeforeReduction: fromCents(taxBeforeCents),
    reduction: fromCents(reductionCents),
    tax: fromCents(taxCents),
  };
}

export function irrfMethodLabel(method: IrrfMethod): string {
  return method === "simplified" ? "Desconto simplificado" : "Deduções legais";
}

export function irrfSteps(computation: IrrfComputation): CalculationStep[] {
  const dependentUnit = computation.rule.referenceValues?.["dependentDeduction"] ?? 0;

  return [
    {
      label: "Rendimentos tributáveis",
      value: computation.taxableEarnings,
      note: "Soma das rubricas com incidência de IRRF.",
    },
    {
      label: "Deduções legais",
      value: computation.legalDeductionsTotal,
      children: [
        { label: "(−) INSS", value: computation.inss },
        {
          label: "(−) Dedução de dependentes",
          expression: `${computation.dependents} × ${formatCurrency(dependentUnit)}`,
          value: computation.dependentDeduction,
        },
        {
          label: "(−) Outras deduções legais",
          value: computation.otherLegalDeductions,
          note: "Descontos marcados como dedutíveis do IRRF.",
        },
      ],
    },
    {
      label: "Desconto simplificado",
      value: computation.simplifiedDiscount,
      note: "Alternativa às deduções legais.",
    },
    {
      label: "Método utilizado",
      expression: irrfMethodLabel(computation.method),
      note: "O sistema aplica automaticamente a opção mais vantajosa (menor base de cálculo).",
    },
    {
      label: "Base de cálculo do IRRF",
      expression: `${formatCurrency(computation.taxableEarnings)} − ${formatCurrency(
        computation.method === "simplified"
          ? computation.simplifiedDiscount
          : computation.legalDeductionsTotal,
      )}`,
      value: computation.base,
    },
    {
      label: "Imposto conforme a tabela",
      expression: `${formatCurrency(computation.base)} × ${formatPercent(
        computation.rate,
        1,
      )} − ${formatCurrency(computation.bracketDeduction)}`,
      value: computation.taxBeforeReduction,
      note: `Faixa aplicada: ${computation.bracket.label ?? ""} (parcela a deduzir de ${formatCurrency(
        computation.bracketDeduction,
      )}).`,
    },
    {
      label: "Redução mensal de 2026",
      value: computation.reduction,
      note: "Redução da Lei 15.270/2025, calculada sobre os rendimentos tributáveis e limitada ao imposto devido.",
    },
    {
      label: "IRRF final",
      expression: `${formatCurrency(computation.taxBeforeReduction)} − ${formatCurrency(
        computation.reduction,
      )}`,
      value: computation.tax,
    },
  ];
}

export const irrfCalculator: Calculator<IrrfInput> = {
  id: "irrf",
  name: "IRRF",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const computation = computeIrrf(input, referenceDate);
    if (!computation) {
      return {
        ok: false,
        reason: "missing-rule",
        message: "Não há tabela de IRRF registrada para a competência informada.",
      };
    }

    return {
      ok: true,
      values: [
        { key: "base", label: "Base de IRRF", value: computation.base },
        {
          key: "irrf",
          label: "IRRF",
          value: computation.tax,
          sign: "negative",
          emphasis: true,
        },
      ],
      steps: irrfSteps(computation),
      appliedRules: [ruleReference(computation.rule)],
    };
  },
};
