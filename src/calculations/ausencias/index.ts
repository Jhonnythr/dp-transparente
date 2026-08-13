import { formatCurrency } from "@/lib/format";
import { fromCents, toCents } from "@/lib/money";

import { findRule, todayISO } from "../rules";
import type { LegalRule } from "../rules";
import type { CalculationStep } from "../types";

/** Parâmetros informados pelo usuário para uma ocorrência de falta. */
export interface AbsenceParams {
  /** Quantidade de dias de falta (dia completo). */
  days: number;
  /** Tipo de falta — nesta versão apenas "dia completo" é calculado. */
  type?: "dia" | "horas";
  /** Descontar o DSR correspondente à falta. */
  discountDsr: boolean;
  /** Sobrescreve a quantidade de DSRs a descontar (modo avançado). */
  dsrDays?: number;
  /** Sobrescreve os dias úteis considerados (modo avançado). */
  businessDays?: number;
  /** Sobrescreve os repousos considerados (modo avançado). */
  restDays?: number;
}

export interface AbsenceComputation {
  rule: LegalRule;
  /** Remuneração usada como base do desconto. */
  remuneration: number;
  /** Jornada mensal informada (horas). */
  monthlyHours: number;
  /** Divisor de dias utilizado (mês comercial). */
  dayDivisor: number;
  dayValue: number;
  days: number;
  absenceAmount: number;
  /** DSR é tratado sempre como rubrica separada. */
  discountDsr: boolean;
  businessDays: number;
  restDays: number;
  dsrDays: number;
  dsrAmount: number;
  total: number;
}

export interface AbsenceInput extends AbsenceParams {
  remuneration: number;
  monthlyHours: number;
}

/**
 * Desconto de falta (dia completo) e, opcionalmente, do DSR correspondente.
 * Divisores e parâmetros vêm da camada de regras legais, nunca da interface.
 */
export function computeAbsence(
  input: AbsenceInput,
  referenceDate: string = todayISO(),
): AbsenceComputation | null {
  const rule = findRule("outros", referenceDate);
  const values = rule?.referenceValues;
  if (!rule || !values) return null;

  const dayDivisor = values["diasMes"] ?? 30;
  const businessDays = input.businessDays ?? values["diasUteisMes"] ?? 25;
  const restDays = input.restDays ?? values["repousosMes"] ?? 5;
  const dsrPerAbsence = values["dsrPorFalta"] ?? 1;

  const days = Math.max(0, Math.trunc(input.days || 0));
  const remunerationCents = Math.max(0, toCents(input.remuneration));
  const dayValueCents = Math.round(remunerationCents / dayDivisor);
  const absenceCents = dayValueCents * days;

  const dsrDays = input.discountDsr
    ? Math.max(0, Math.trunc(input.dsrDays ?? Math.min(days * dsrPerAbsence, restDays)))
    : 0;
  const dsrCents = dayValueCents * dsrDays;

  return {
    rule,
    remuneration: fromCents(remunerationCents),
    monthlyHours: input.monthlyHours,
    dayDivisor,
    dayValue: fromCents(dayValueCents),
    days,
    absenceAmount: fromCents(absenceCents),
    discountDsr: input.discountDsr,
    businessDays,
    restDays,
    dsrDays,
    dsrAmount: fromCents(dsrCents),
    total: fromCents(absenceCents + dsrCents),
  };
}

export function absenceSteps(computation: AbsenceComputation): CalculationStep[] {
  return [
    { label: "Salário considerado", value: computation.remuneration },
    {
      label: "Jornada",
      expression: `${computation.monthlyHours} horas mensais`,
      note: `Para faltas em dias, o desconto usa o divisor de ${computation.dayDivisor} dias do salário mensal.`,
    },
    {
      label: "Valor do dia",
      expression: `${formatCurrency(computation.remuneration)} ÷ ${computation.dayDivisor}`,
      value: computation.dayValue,
    },
    { label: "Quantidade", expression: `${computation.days} dia(s)` },
    {
      label: "Valor da falta",
      expression: `${computation.days} × ${formatCurrency(computation.dayValue)}`,
      value: computation.absenceAmount,
    },
    {
      label: "DSR",
      children: [
        {
          label: "Desconto de DSR",
          expression: computation.discountDsr ? "Sim" : "Não",
        },
        { label: "Dias úteis considerados", expression: String(computation.businessDays) },
        { label: "Repousos no mês", expression: String(computation.restDays) },
        { label: "DSRs considerados", expression: String(computation.dsrDays) },
        {
          label: "Valor do DSR",
          ...(computation.dsrDays > 0
            ? {
                expression: `${computation.dsrDays} × ${formatCurrency(computation.dayValue)}`,
              }
            : {}),
          value: computation.dsrAmount,
          note: computation.discountDsr
            ? "O DSR é tratado como rubrica separada da falta."
            : "Nenhum DSR descontado, conforme a opção informada.",
        },
      ],
    },
    {
      label: "Total do desconto",
      expression: `${formatCurrency(computation.absenceAmount)} + ${formatCurrency(
        computation.dsrAmount,
      )}`,
      value: computation.total,
    },
  ];
}
