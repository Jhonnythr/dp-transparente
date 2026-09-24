/**
 * 13º salário (gratificação natalina — Lei 4.090/1962 e Lei 4.749/1965).
 *
 * - 13º = remuneração-base × avos ÷ 12 (mês com 15+ dias trabalhados = 1 avo).
 * - 1ª parcela: adiantamento de 50% (ou 100% em "adiantamento integral"), sem
 *   retenção de INSS/IRRF; FGTS incide no mês em que é pago.
 * - INSS e IRRF: apurados sobre o valor TOTAL do 13º, separadamente da
 *   remuneração mensal, e descontados na parcela final (dezembro).
 * - IRRF: tributação exclusiva, somente deduções legais (sem desconto
 *   simplificado), com a redução de 2026 aplicada pelo motor de IRRF.
 */
import { formatCurrency } from "@/lib/format";
import { fromCents, multiplyCents, sumCents, toCents } from "@/lib/money";

import { computeFgts } from "../fgts";
import { computeInss, inssSteps, ruleReference } from "../inss";
import { computeIrrf, irrfSteps } from "../irrf";
import { findRubric } from "../rubricas";
import type { DiscountItem } from "../salary";
import type {
  CalculationResult,
  CalculationStep,
  CalculationValue,
  Calculator,
} from "../types";

export type ThirteenthPaymentMode = "two-installments" | "full-advance";

export interface ThirteenthInput {
  /** Remuneração fixa (bruta) considerada no 13º. */
  grossSalary: number;
  /** Média de variáveis informada manualmente. */
  averages?: number;
  /** Quantidade de avos (1 a 12). */
  months: number;
  dependents: number;
  paymentMode?: ThirteenthPaymentMode;
  discounts?: DiscountItem[];
  referenceDate?: string;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Avos do 13º no ano a partir da data de admissão: o mês da admissão conta se
 * houver ao menos 15 dias de trabalho; os meses seguintes contam integralmente.
 */
export function avosFromAdmission(admissionISO: string, year: number): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(admissionISO);
  if (!match) return 12;
  const [aYear, aMonth, aDay] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (aYear < year) return 12;
  if (aYear > year) return 0;
  const worked = daysInMonth(aYear, aMonth) - aDay + 1;
  return 12 - aMonth + (worked >= 15 ? 1 : 0);
}

const rubricName = (id: string, fallback: string) => findRubric(id)?.name ?? fallback;

export const thirteenthCalculator: Calculator<ThirteenthInput> = {
  id: "decimo-terceiro",
  name: "13º salário",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const reference = input.referenceDate ?? referenceDate ?? `${new Date().getFullYear()}-12-01`;
    const fieldErrors: Record<string, string> = {};
    if (!(input.grossSalary > 0)) fieldErrors["grossSalary"] = "Informe a remuneração base.";
    const months = Math.trunc(input.months);
    if (!(months >= 1 && months <= 12)) fieldErrors["months"] = "Os avos devem estar entre 1 e 12.";
    if ((input.averages ?? 0) < 0) fieldErrors["averages"] = "A média não pode ser negativa.";
    if (input.dependents < 0) fieldErrors["dependents"] = "Dependentes inválidos.";
    if (Object.keys(fieldErrors).length) {
      return { ok: false, reason: "invalid-input", message: "Revise os campos destacados.", fieldErrors };
    }

    const mode: ThirteenthPaymentMode = input.paymentMode ?? "two-installments";
    const fixedCents = toCents(input.grossSalary);
    const averagesCents = Math.max(0, toCents(input.averages ?? 0));
    const baseCents = fixedCents + averagesCents;
    const totalCents = Math.round((baseCents * months) / 12);
    const advanceCents = mode === "full-advance" ? totalCents : multiplyCents(totalCents, 0.5);
    const balanceCents = totalCents - advanceCents;

    // Incidências a partir da biblioteca de rubricas.
    const rubric13 = findRubric("decimo-terceiro");
    const rubricAdv = findRubric("adiantamento-13");
    const inssBaseCents = rubric13?.incidence.inss === false ? 0 : totalCents;
    const irrfEarningsCents = rubric13?.incidence.irrf === false ? 0 : totalCents;
    const fgtsAdvanceBase = rubricAdv?.incidence.fgts === false ? 0 : advanceCents;
    const fgtsBalanceBase = rubric13?.incidence.fgts === false ? 0 : balanceCents;

    const discounts = (input.discounts ?? []).filter((item) => toCents(item.amount) > 0);
    const otherCents = sumCents(discounts.map((item) => toCents(item.amount)));
    const deductibleCents = sumCents(
      discounts.filter((item) => item.irrfDeductible).map((item) => toCents(item.amount)),
    );

    const inss = computeInss(fromCents(inssBaseCents), reference);
    const fgtsAdv = computeFgts(fromCents(fgtsAdvanceBase), reference);
    const fgtsBal = computeFgts(fromCents(fgtsBalanceBase), reference);
    if (!inss || !fgtsAdv || !fgtsBal) {
      return { ok: false, reason: "missing-rule", message: "Não há tabelas legais para o ano informado." };
    }
    const irrf = computeIrrf(
      {
        taxableEarnings: fromCents(irrfEarningsCents),
        inss: inss.total,
        dependents: input.dependents,
        otherLegalDeductions: fromCents(deductibleCents),
        allowSimplified: false,
      },
      reference,
    );
    if (!irrf) {
      return { ok: false, reason: "missing-rule", message: "Não há tabela de IRRF para o ano informado." };
    }

    const inssCents = toCents(inss.total);
    const irrfCents = toCents(irrf.tax);
    const firstDiscountsCents = 0;
    const firstNetCents = advanceCents - firstDiscountsCents;
    const secondDiscountsCents = inssCents + irrfCents + otherCents;
    const secondNetCents = balanceCents - secondDiscountsCents;
    const totalNetCents = firstNetCents + secondNetCents;
    const fgtsTotalCents = toCents(fgtsAdv.amount) + toCents(fgtsBal.amount);

    const warnings: string[] = [
      "A 1ª parcela deve ser paga entre fevereiro e 30/11 e a 2ª até 20/12 (Lei 4.749/1965).",
      "A quantidade de avos pode variar em situações de afastamento ou outras ocorrências trabalhistas específicas. Para esses casos, ajuste os avos manualmente.",
    ];
    if (mode === "full-advance") {
      warnings.push(
        "Adiantamento integral: INSS e IRRF do 13º continuam sendo apurados sobre o total em dezembro; como não há saldo a pagar, esses descontos são retidos na folha de dezembro.",
      );
    }
    if (inss.cappedByCeiling) warnings.push("A base do INSS do 13º foi limitada ao teto previdenciário.");
    if (secondNetCents < 0 && mode !== "full-advance") {
      warnings.push("Os descontos superam o saldo da 2ª parcela.");
    }

    const v = (key: string, label: string, cents: number, extra: Partial<CalculationValue> = {}) =>
      ({ key, label, value: fromCents(cents), ...extra }) as CalculationValue;

    const values: CalculationValue[] = [
      v("total.bruto", "13º bruto total", totalCents, { emphasis: true, hint: `${months}/12 avos` }),
      v("total.base", "Base do 13º (remuneração fixa + média)", baseCents),
      v("first.bruto", "1ª parcela — 13º bruto", totalCents),
      v("first.adiantamento", "1ª parcela — adiantamento", advanceCents, { sign: "positive" }),
      v("first.descontos", "1ª parcela — descontos", firstDiscountsCents, { sign: "negative" }),
      v("first.liquido", "Líquido da 1ª parcela", firstNetCents, { emphasis: true }),
      v("second.total", "2ª parcela — 13º total", totalCents),
      v("second.primeira", "(−) 1ª parcela", advanceCents, { sign: "negative" }),
      v("second.inss", "(−) INSS do 13º", inssCents, { sign: "negative" }),
      v("second.irrf", "(−) IRRF do 13º", irrfCents, { sign: "negative" }),
      v("second.outros", "(−) Outros descontos", otherCents, { sign: "negative" }),
      v("second.liquido", "Líquido da 2ª parcela", secondNetCents, { emphasis: true }),
      v("net.total", "Total líquido recebido de 13º", totalNetCents, { emphasis: true, hint: "Líquido da 1ª + líquido da 2ª parcela" }),
      v("fgts.primeira", "FGTS sobre a 1ª parcela", toCents(fgtsAdv.amount), { hint: "Encargo da empresa — não desconta do trabalhador" }),
      v("fgts.segunda", "FGTS sobre a 2ª parcela", toCents(fgtsBal.amount)),
      v("fgts.total", "FGTS total do 13º", fgtsTotalCents),
      v("irrf.base", "Base de IRRF do 13º", toCents(irrf.base)),
    ];

    const steps: CalculationStep[] = [
      {
        label: "Base do 13º",
        value: fromCents(baseCents),
        children: [
          { label: "Remuneração fixa", value: fromCents(fixedCents) },
          { label: "Média de variáveis", value: fromCents(averagesCents) },
        ],
      },
      { label: "Avos", expression: `${months}/12` },
      {
        label: "13º bruto",
        expression: `${formatCurrency(fromCents(baseCents))} × ${months} ÷ 12`,
        value: fromCents(totalCents),
      },
      {
        label: `1ª parcela (${rubricName("adiantamento-13", "adiantamento")})`,
        expression: mode === "full-advance" ? "100% do 13º" : `50% × ${formatCurrency(fromCents(totalCents))}`,
        value: fromCents(advanceCents),
        note: "Sem retenção de INSS/IRRF no adiantamento.",
      },
      {
        label: "INSS do 13º (separado do salário mensal)",
        value: inss.total,
        children: inssSteps(inss),
      },
      {
        label: "IRRF do 13º (tributação exclusiva)",
        value: irrf.tax,
        note: "Somente deduções legais; o desconto simplificado não se aplica ao 13º.",
        children: irrfSteps(irrf),
      },
      {
        label: "2ª parcela líquida",
        expression: `${formatCurrency(fromCents(totalCents))} − ${formatCurrency(fromCents(advanceCents))} − ${formatCurrency(inss.total)} − ${formatCurrency(irrf.tax)} − ${formatCurrency(fromCents(otherCents))}`,
        value: fromCents(secondNetCents),
      },
      {
        label: "FGTS do 13º",
        value: fromCents(fgtsTotalCents),
        note: "Encargo da empresa: não reduz o líquido do trabalhador.",
        children: [
          { label: "Sobre a 1ª parcela (mês do pagamento)", expression: `${formatCurrency(fgtsAdv.base)} × 8%`, value: fgtsAdv.amount },
          { label: "Sobre a 2ª parcela (dezembro)", expression: `${formatCurrency(fgtsBal.base)} × 8%`, value: fgtsBal.amount },
        ],
      },
      { label: "Total líquido recebido", value: fromCents(totalNetCents) },
    ];

    return {
      ok: true,
      values,
      steps,
      appliedRules: [ruleReference(inss.rule), ruleReference(irrf.rule), ruleReference(fgtsAdv.rule)],
      warnings,
    };
  },
};
