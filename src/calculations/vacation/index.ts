/**
 * Cálculo de FÉRIAS — remuneração de férias, 1/3 constitucional, abono
 * pecuniário e respectivo terço, com INSS, IRRF e demais descontos.
 *
 * Reutiliza integralmente o motor existente: tabelas legais por vigência
 * (`findRule`), INSS progressivo (`computeInss`), IRRF mensal (`computeIrrf`),
 * FGTS (`computeFgts`), biblioteca de rubricas (incidências) e aritmética
 * monetária em centavos (`@/lib/money`). Nenhuma fórmula é duplicada.
 *
 * As incidências de cada verba NÃO são fixadas aqui: vêm da biblioteca de
 * rubricas (eSocial). O IRRF das férias é apurado separadamente dos demais
 * rendimentos do mês, conforme orientação da Receita Federal.
 */

import { formatCurrency } from "@/lib/format";
import { fromCents, multiplyCents, sumCents, toCents } from "@/lib/money";

import { computeFgts, fgtsSteps } from "../fgts";
import { computeInss, inssSteps, ruleReference } from "../inss";
import { computeIrrf, irrfMethodLabel, irrfSteps } from "../irrf";
import { findRubric } from "../rubricas";
import { todayISO } from "../rules";
import type { DiscountItem } from "../salary";
import type {
  Calculator,
  CalculationResult,
  CalculationStep,
  CalculationValue,
} from "../types";
import { addDaysISO, holidayName, weekdayOf, WEEKDAY_NAMES } from "./feriados";

export const VACATION_ENTITLEMENT_DAYS = 30;

export interface VacationInput {
  /** Salário base mensal. */
  baseSalary: number;
  /** Média mensal de adicionais/variáveis que compõem a base de férias. */
  averages?: number;
  /** Dias de férias efetivamente gozados. */
  vacationDays: number;
  /** Abono pecuniário (venda de até 1/3 do período). */
  sellVacation?: boolean;
  soldDays?: number;
  /** Modo proporcional (avos), sem lógica de rescisão. */
  proportional?: boolean;
  months?: number;
  /** Dependentes para dedução do IRRF. */
  dependents: number;
  /** Data de início das férias (ISO), opcional — usada nas validações legais. */
  startDate?: string;
  discounts?: DiscountItem[];
  referenceDate?: string;
}

/** Limite legal de dias vendidos (1/3 do período de direito — art. 143 CLT). */
export function maxSoldDays(entitlementDays: number = VACATION_ENTITLEMENT_DAYS): number {
  return Math.floor(entitlementDays / 3);
}

interface Component {
  key: string;
  label: string;
  rubricId: string;
  cents: number;
  inss: boolean;
  irrf: boolean;
  fgts: boolean;
}

function componentFrom(
  key: string,
  rubricId: string,
  fallbackLabel: string,
  cents: number,
): Component {
  const rubric = findRubric(rubricId);
  return {
    key,
    label: rubric?.name ?? fallbackLabel,
    rubricId,
    cents,
    inss: rubric?.incidence.inss ?? false,
    irrf: rubric?.incidence.irrf ?? false,
    fgts: rubric?.incidence.fgts ?? false,
  };
}

export const vacationCalculator: Calculator<VacationInput> = {
  id: "ferias",
  name: "Férias",
  status: "available",
  calculate: (input, referenceDate): CalculationResult => {
    const reference = input.referenceDate ?? referenceDate ?? todayISO();

    const baseSalaryCents = toCents(input.baseSalary);
    const averagesCents = Math.max(0, toCents(input.averages ?? 0));
    const vacationDays = Math.trunc(input.vacationDays || 0);
    const proportional = input.proportional === true;
    const months = Math.trunc(input.months ?? 0);
    const selling = input.sellVacation === true;
    const soldDays = selling ? Math.trunc(input.soldDays ?? 0) : 0;

    // ---------- Validações ----------
    const fieldErrors: Record<string, string> = {};
    if (baseSalaryCents <= 0) fieldErrors["baseSalary"] = "Informe um salário maior que zero.";
    if (!proportional && (vacationDays < 1 || vacationDays > VACATION_ENTITLEMENT_DAYS)) {
      fieldErrors["vacationDays"] = `Informe de 1 a ${VACATION_ENTITLEMENT_DAYS} dias de férias.`;
    }
    if (proportional && (months < 1 || months > 12)) {
      fieldErrors["months"] = "Informe de 1 a 12 avos.";
    }
    if (selling) {
      const limit = maxSoldDays();
      if (soldDays < 1) fieldErrors["soldDays"] = "Informe quantos dias serão vendidos.";
      else if (soldDays > limit) {
        fieldErrors["soldDays"] = `O abono pecuniário é limitado a ${limit} dias (1/3 do período).`;
      } else if (!proportional && vacationDays + soldDays > VACATION_ENTITLEMENT_DAYS) {
        fieldErrors["soldDays"] =
          `Dias gozados + dias vendidos não podem passar de ${VACATION_ENTITLEMENT_DAYS} dias.`;
      }
    }
    if (input.startDate && weekdayOf(input.startDate) === null) {
      fieldErrors["startDate"] = "Data inválida.";
    }

    if (Object.keys(fieldErrors).length) {
      return {
        ok: false,
        reason: "invalid-input",
        message: "Revise os dados informados para calcular as férias.",
        fieldErrors,
      };
    }

    // ---------- Base de férias ----------
    const vacationBaseCents = baseSalaryCents + averagesCents;

    const feriasCents = proportional
      ? multiplyCents(vacationBaseCents, months / 12)
      : multiplyCents(vacationBaseCents, vacationDays / VACATION_ENTITLEMENT_DAYS);
    const tercoCents = multiplyCents(feriasCents, 1 / 3);

    const abonoCents = soldDays
      ? multiplyCents(vacationBaseCents, soldDays / VACATION_ENTITLEMENT_DAYS)
      : 0;
    const tercoAbonoCents = abonoCents ? multiplyCents(abonoCents, 1 / 3) : 0;

    const components: Component[] = [
      componentFrom("ferias", "ferias-gozadas", "Remuneração das férias", feriasCents),
      componentFrom("terco", "terco-ferias", "1/3 constitucional", tercoCents),
      ...(abonoCents
        ? [
            componentFrom("abono", "abono-pecuniario", "Abono pecuniário", abonoCents),
            componentFrom(
              "terco-abono",
              "terco-abono-pecuniario",
              "1/3 sobre abono pecuniário",
              tercoAbonoCents,
            ),
          ]
        : []),
    ];

    const grossCents = sumCents(components.map((item) => item.cents));
    const inssBaseCents = sumCents(components.filter((i) => i.inss).map((i) => i.cents));
    const irrfEarningsCents = sumCents(components.filter((i) => i.irrf).map((i) => i.cents));
    const fgtsBaseCents = sumCents(components.filter((i) => i.fgts).map((i) => i.cents));

    // ---------- Outros descontos ----------
    const discounts = (input.discounts ?? []).filter((item) => toCents(item.amount) > 0);
    const otherDiscountsCents = sumCents(discounts.map((item) => toCents(item.amount)));
    const irrfDeductibleCents = sumCents(
      discounts.filter((item) => item.irrfDeductible).map((item) => toCents(item.amount)),
    );

    // ---------- INSS / IRRF / FGTS (motores existentes) ----------
    // Férias que atravessam dois meses: o INSS é apurado por competência,
    // proporcional aos dias de férias em cada mês.
    let inssParts: { label: string; days: number; computation: NonNullable<ReturnType<typeof computeInss>> }[] = [];
    let splitDays: [number, number] | null = null;
    if (input.startDate && !proportional && weekdayOf(input.startDate) !== null) {
      const [y, m, d] = input.startDate.split("-").map(Number) as [number, number, number];
      const monthDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const firstDays = Math.min(vacationDays, monthDays - d + 1);
      if (firstDays < vacationDays) splitDays = [firstDays, vacationDays - firstDays];
      if (splitDays) {
        const firstCents = Math.round((inssBaseCents * splitDays[0]) / vacationDays);
        const secondCents = inssBaseCents - firstCents;
        const ny = m === 12 ? y + 1 : y;
        const nm = m === 12 ? 1 : m + 1;
        const nextRef = `${ny}-${String(nm).padStart(2, "0")}-01`;
        const monthName = (mm: number, yy: number) => `${String(mm).padStart(2, "0")}/${yy}`;
        const a = computeInss(fromCents(firstCents), reference);
        const b = computeInss(fromCents(secondCents), nextRef);
        if (a && b) {
          inssParts = [
            { label: `Competência ${monthName(m, y)} — ${splitDays[0]} dia(s)`, days: splitDays[0], computation: a },
            { label: `Competência ${monthName(nm, ny)} — ${splitDays[1]} dia(s)`, days: splitDays[1], computation: b },
          ];
        }
      }
    }
    const singleInss = computeInss(fromCents(inssBaseCents), reference);
    const inss =
      inssParts.length === 2 && singleInss
        ? {
            ...singleInss,
            base: fromCents(sumCents(inssParts.map((p) => toCents(p.computation.base)))),
            total: fromCents(sumCents(inssParts.map((p) => toCents(p.computation.total)))),
            cappedByCeiling: inssParts.some((p) => p.computation.cappedByCeiling),
          }
        : singleInss;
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

    const totalDiscountsCents = toCents(inss.total) + toCents(irrf.tax) + otherDiscountsCents;
    const netCents = grossCents - totalDiscountsCents;

    // ---------- Avisos legais da data de início ----------
    const warnings: string[] = [];
    if (input.startDate) {
      const weekday = weekdayOf(input.startDate)!;
      const holiday = holidayName(input.startDate);
      if (holiday) {
        warnings.push(
          `O início das férias cai em feriado nacional (${holiday}). As férias não devem começar em feriado (art. 134, §3º, da CLT).`,
        );
      }
      if (weekday === 0 || weekday === 6) {
        warnings.push(
          `O início das férias cai em ${WEEKDAY_NAMES[weekday]}, dia de descanso semanal/folga. As férias não devem começar em dia de repouso.`,
        );
      }
      const deadline = addDaysISO(input.startDate, -2);
      if (deadline) {
        warnings.push(
          `A remuneração das férias deve ser paga até 2 dias antes do início, ou seja, até ${deadline
            .split("-")
            .reverse()
            .join("/")} (art. 145 da CLT).`,
        );
      }
    }
    if (splitDays) {
      warnings.push(
        `As férias atravessam dois meses: o INSS foi calculado em duas partes (${splitDays[0]} e ${splitDays[1]} dias), uma em cada competência. O IRRF incide sobre o total no mês do pagamento.`,
      );
    }
    if (inss.cappedByCeiling) {
      warnings.push("A base do INSS foi limitada ao teto previdenciário vigente.");
    }
    if (netCents < 0) warnings.push("Os descontos informados superam os proventos das férias.");
    warnings.push(`Método de IRRF aplicado: ${irrfMethodLabel(irrf.method)}.`);

    // ---------- Resultado ----------
    const values: CalculationValue[] = [
      {
        key: "ferias",
        label: "Remuneração das férias",
        value: fromCents(feriasCents),
        sign: "positive",
        hint: proportional
          ? `${months}/12 avos da base de férias`
          : `${vacationDays} dia(s) de férias`,
      },
      { key: "terco", label: "1/3 constitucional", value: fromCents(tercoCents), sign: "positive" },
      ...(abonoCents
        ? [
            {
              key: "abono",
              label: "Abono pecuniário",
              value: fromCents(abonoCents),
              sign: "positive" as const,
              hint: `${soldDays} dia(s) vendidos — verba indenizatória`,
            },
            {
              key: "terco-abono",
              label: "1/3 sobre abono",
              value: fromCents(tercoAbonoCents),
              sign: "positive" as const,
            },
          ]
        : []),
      { key: "gross", label: "Total bruto", value: fromCents(grossCents), sign: "positive" },
      { key: "inss-base", label: "Base de INSS", value: inss.base },
      { key: "inss", label: "INSS", value: inss.total, sign: "negative" },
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
        hint: "Não é descontado do trabalhador.",
      },
      {
        key: "net",
        label: "Férias líquidas",
        value: fromCents(netCents),
        emphasis: true,
      },
    ];

    const steps: CalculationStep[] = [
      { label: "Salário base", value: fromCents(baseSalaryCents) },
      ...(averagesCents
        ? [
            {
              label: "Médias/adicionais",
              value: fromCents(averagesCents),
              note: "Valor médio mensal informado, incorporado à base de férias.",
            },
          ]
        : []),
      {
        label: "Base de férias",
        ...(averagesCents
          ? {
              expression: `${formatCurrency(fromCents(baseSalaryCents))} + ${formatCurrency(
                fromCents(averagesCents),
              )}`,
            }
          : {}),
        value: fromCents(vacationBaseCents),
      },

      {
        label: proportional ? "Avos de férias" : "Dias de férias",
        expression: proportional ? `${months}/12` : `${vacationDays} dia(s)`,
      },
      {
        label: "Remuneração das férias",
        expression: proportional
          ? `${formatCurrency(fromCents(vacationBaseCents))} × ${months} ÷ 12`
          : `${formatCurrency(fromCents(vacationBaseCents))} ÷ 30 × ${vacationDays}`,
        value: fromCents(feriasCents),
      },
      {
        label: "1/3 constitucional",
        expression: `${formatCurrency(fromCents(feriasCents))} ÷ 3`,
        value: fromCents(tercoCents),
      },
      ...(abonoCents
        ? [
            {
              label: "Abono pecuniário",
              expression: `${formatCurrency(fromCents(vacationBaseCents))} ÷ 30 × ${soldDays}`,
              value: fromCents(abonoCents),
              note: "Verba indenizatória: sem INSS, sem FGTS e isenta de IRRF.",
            },
            {
              label: "1/3 sobre abono pecuniário",
              expression: `${formatCurrency(fromCents(abonoCents))} ÷ 3`,
              value: fromCents(tercoAbonoCents),
              note: "Segue a natureza do abono pecuniário.",
            },
          ]
        : []),
      { label: "Total bruto", value: fromCents(grossCents) },
      {
        label: "Incidências das verbas de férias",
        note: "Classificação da biblioteca de rubricas do CalculaDP, baseada nas tabelas do eSocial.",
        children: components.map((item) => ({
          label: item.label,
          value: fromCents(item.cents),
          expression: `INSS: ${item.inss ? "sim" : "não"} · IRRF: ${
            item.irrf ? "sim" : "não"
          } · FGTS: ${item.fgts ? "sim" : "não"}`,
        })),
      },
      inssParts.length === 2
        ? {
            label: "INSS (férias divididas entre duas competências)",
            value: inss.total,
            note: "A base de INSS (férias + 1/3) foi dividida proporcionalmente aos dias de férias em cada mês, e cada parte foi calculada com a tabela da sua competência.",
            children: inssParts.map((part) => ({
              label: part.label,
              value: part.computation.total,
              children: inssSteps(part.computation),
            })),
          }
        : { label: "INSS", children: inssSteps(inss) },
      {
        label: "IRRF das férias",
        note: "Férias e 1/3 são tributados no mês do pagamento, separadamente dos demais rendimentos do mês.",
        children: irrfSteps(irrf),
      },
      { label: "FGTS", children: fgtsSteps(fgts) },
      {
        label: "Outros descontos",
        value: fromCents(otherDiscountsCents),
        children: discounts.length
          ? discounts.map((item) => ({
              label: item.description || "Desconto",
              value: item.amount,
              note: item.irrfDeductible
                ? "Dedutível da base do IRRF."
                : "Não reduz a base do IRRF.",
            }))
          : [{ label: "Nenhum desconto informado.", value: 0 }],
      },
      {
        label: "Total de descontos",
        expression: "INSS + IRRF + demais descontos",
        value: fromCents(totalDiscountsCents),
      },
      {
        label: "Férias líquidas",
        expression: `${formatCurrency(fromCents(grossCents))} − ${formatCurrency(
          fromCents(totalDiscountsCents),
        )}`,
        value: fromCents(netCents),
      },
    ];

    // ---------- Divisão por mês (férias que atravessam dois meses) ----------
    const monthValues: CalculationValue[] = [];
    const monthSteps: CalculationStep[] = [];
    if (splitDays && inssParts.length === 2) {
      const MONTH_NAMES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
      const [sy, sm] = input.startDate!.split("-").map(Number) as [number, number];
      const feriasFirst = Math.round((feriasCents * splitDays[0]) / vacationDays);
      const tercoFirst = Math.round((tercoCents * splitDays[0]) / vacationDays);
      const parts = [
        { days: splitDays[0], ferias: feriasFirst, terco: tercoFirst, y: sy, m: sm },
        {
          days: splitDays[1],
          ferias: feriasCents - feriasFirst,
          terco: tercoCents - tercoFirst,
          y: sm === 12 ? sy + 1 : sy,
          m: sm === 12 ? 1 : sm + 1,
        },
      ];
      parts.forEach((part, index) => {
        const name = `${MONTH_NAMES[part.m - 1]}/${part.y}`;
        const inssPart = inssParts[index]!.computation;
        const grossPart = part.ferias + part.terco;
        const prefix = `mes${index + 1}`;
        monthValues.push(
          { key: `${prefix}.titulo`, label: name, value: part.days, kind: "number", hint: `${part.days} dia(s) de férias` },
          { key: `${prefix}.ferias`, label: `Férias (${part.days} dias)`, value: fromCents(part.ferias), sign: "positive" },
          { key: `${prefix}.terco`, label: "1/3 constitucional", value: fromCents(part.terco), sign: "positive" },
          { key: `${prefix}.bruto`, label: "Bruto do mês", value: fromCents(grossPart) },
          { key: `${prefix}.inss`, label: "INSS do mês", value: inssPart.total, sign: "negative" },
          { key: `${prefix}.fgts`, label: "FGTS do mês (empresa)", value: fromCents(multiplyCents(grossPart, fgts.rate)) },
        );
        monthSteps.push({
          label: `${name} — ${part.days} dia(s)`,
          value: fromCents(grossPart),
          children: [
            { label: "Férias", expression: `${formatCurrency(fromCents(vacationBaseCents))} × ${part.days} ÷ 30`, value: fromCents(part.ferias) },
            { label: "1/3 constitucional", value: fromCents(part.terco) },
            { label: "INSS do mês", value: inssPart.total },
          ],
        });
      });
    }

    return {
      ok: true,
      values: [...values, ...monthValues],
      steps: [...steps, ...monthSteps],
      appliedRules: [ruleReference(inss.rule), ruleReference(irrf.rule), ruleReference(fgts.rule)],
      warnings,
    };
  },
};
