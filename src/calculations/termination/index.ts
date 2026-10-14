/**
 * Rescisão do contrato de trabalho.
 *
 * Reutiliza: INSS/IRRF/FGTS (motores), 13º (thirteenthCalculator), biblioteca de
 * rubricas (incidências) e aritmética em centavos. Bases separadas por natureza:
 * - saldo de salário: INSS + IRRF mensal + FGTS
 * - 13º proporcional: INSS/IRRF próprios (motor de 13º) + FGTS
 * - aviso indenizado: só FGTS
 * - férias indenizadas + 1/3 e indenização art. 479: sem INSS/IRRF/FGTS
 */
import { formatCurrency, formatDate } from "@/lib/format";
import { fromCents, multiplyCents, sumCents, toCents } from "@/lib/money";

import { computeFgts } from "../fgts";
import { computeInss, ruleReference } from "../inss";
import { computeIrrf } from "../irrf";
import { findRubric } from "../rubricas";
import type { DiscountItem } from "../salary";
import { thirteenthCalculator } from "../thirteenth";
import type {
  AppliedRuleReference,
  CalculationResult,
  CalculationStep,
  CalculationValue,
  Calculator,
} from "../types";

export type TerminationReason =
  | "sem-justa-causa"
  | "pedido-demissao"
  | "justa-causa"
  | "acordo"
  | "rescisao-indireta"
  | "termino-prazo"
  | "antecipada-empregador"
  | "antecipada-empregado"
  | "culpa-reciproca"
  | "forca-maior"
  | "falecimento-empregado"
  | "falecimento-empregador";

export type ContractType = "indeterminado" | "determinado" | "experiencia";
export type NoticeMode = "trabalhado" | "indenizado" | "nao-devido";
export type EmployeeNoticeStatus = "cumprido" | "nao-cumprido" | "dispensado";

export const REASON_LABELS: Record<TerminationReason, string> = {
  "sem-justa-causa": "Dispensa sem justa causa pelo empregador",
  "pedido-demissao": "Pedido de demissão pelo empregado",
  "justa-causa": "Dispensa por justa causa",
  acordo: "Extinção por acordo — art. 484-A da CLT",
  "rescisao-indireta": "Rescisão indireta — art. 483 da CLT",
  "termino-prazo": "Término normal de contrato por prazo determinado",
  "antecipada-empregador": "Rescisão antecipada de contrato a prazo pelo empregador",
  "antecipada-empregado": "Rescisão antecipada de contrato a prazo pelo empregado",
  "culpa-reciproca": "Culpa recíproca",
  "forca-maior": "Força maior",
  "falecimento-empregado": "Falecimento do empregado",
  "falecimento-empregador": "Falecimento/extinção do empregador individual",
};

export const FIXED_TERM_REASONS: TerminationReason[] = [
  "termino-prazo",
  "antecipada-empregador",
  "antecipada-empregado",
];

export interface TerminationInput {
  grossSalary: number;
  averages?: number;
  admissionDate: string;
  terminationDate: string;
  reason: TerminationReason;
  contractType?: ContractType;
  /** Contratos a prazo. */
  contractEndDate?: string;
  reciprocalClause?: boolean;
  /** Aviso devido pelo empregador. */
  noticeMode?: NoticeMode;
  /** Pedido de demissão. */
  employeeNotice?: EmployeeNoticeStatus;
  /** Art. 480: indenização devida pelo empregado (informada). */
  employeeIndemnity?: number;
  vestedVacationPeriods?: number;
  doubleVacationPeriods?: number;
  fgtsBalance?: number;
  fgtsPreviousMonth?: number;
  dependents: number;
  discounts?: DiscountItem[];
}

interface ReasonRules {
  notice: "employer" | "employer-half" | "employee" | "none";
  thirteenth: boolean;
  proportionalVacation: boolean;
  /** Fator sobre 13º/férias proporcionais/aviso (culpa recíproca = 0,5). */
  factor: number;
  fineRate: number;
  withdrawal: "SIM" | "NÃO" | "ATÉ 80% DO SALDO" | "SIM (dependentes/sucessores)";
  unemployment: "potencial" | "nao" | "analise";
  warning?: string;
}

/** Regras por modalidade (CLT, Lei 8.036/1990, Súmula 14 TST). */
export function reasonRules(reason: TerminationReason): ReasonRules {
  switch (reason) {
    case "sem-justa-causa":
      return { notice: "employer", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0.4, withdrawal: "SIM", unemployment: "potencial" };
    case "rescisao-indireta":
      return { notice: "employer", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0.4, withdrawal: "SIM", unemployment: "potencial", warning: "A rescisão indireta depende do reconhecimento da hipótese legal, normalmente por decisão judicial." };
    case "pedido-demissao":
      return { notice: "employee", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0, withdrawal: "NÃO", unemployment: "nao" };
    case "justa-causa":
      return { notice: "none", thirteenth: false, proportionalVacation: false, factor: 1, fineRate: 0, withdrawal: "NÃO", unemployment: "nao", warning: "A dispensa por justa causa possui regras específicas e deve ser utilizada somente quando a hipótese legal estiver caracterizada." };
    case "acordo":
      return { notice: "employer-half", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0.2, withdrawal: "ATÉ 80% DO SALDO", unemployment: "nao" };
    case "termino-prazo":
      return { notice: "none", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0, withdrawal: "SIM", unemployment: "nao" };
    case "antecipada-empregador":
      return { notice: "none", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0.4, withdrawal: "SIM", unemployment: "potencial" };
    case "antecipada-empregado":
      return { notice: "none", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0, withdrawal: "NÃO", unemployment: "nao" };
    case "culpa-reciproca":
      return { notice: "employer-half", thirteenth: true, proportionalVacation: true, factor: 0.5, fineRate: 0.2, withdrawal: "SIM", unemployment: "nao", warning: "Culpa recíproca reconhecida judicialmente: aviso prévio, 13º e férias proporcionais pela metade (Súmula 14 do TST) e multa do FGTS de 20%." };
    case "forca-maior":
      return { notice: "none", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0.2, withdrawal: "SIM", unemployment: "analise", warning: "Força maior (art. 501 e 502 da CLT) exige reconhecimento e pode demandar análise jurídica específica. Multa do FGTS de 20%; aviso prévio não calculado automaticamente." };
    case "falecimento-empregado":
      return { notice: "none", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0, withdrawal: "SIM (dependentes/sucessores)", unemployment: "nao", warning: "Os valores são crédito dos dependentes habilitados ou sucessores (Lei 6.858/1980), não um saque comum do trabalhador." };
    case "falecimento-empregador":
      return { notice: "none", thirteenth: true, proportionalVacation: true, factor: 1, fineRate: 0, withdrawal: "SIM", unemployment: "analise", warning: "Falecimento/extinção do empregador individual (art. 483, §2º e 485 da CLT): aviso prévio e multa do FGTS dependem do caso concreto e não foram calculados automaticamente." };
  }
}

// ---------- Datas ----------
function parse(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
const daysIn = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
function addMonths(d: Date, n: number): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + n;
  const target = new Date(Date.UTC(y, m, 1));
  const day = Math.min(d.getUTCDate(), daysIn(target.getUTCFullYear(), target.getUTCMonth()));
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), day));
}

/** Anos completos de serviço. */
export function fullYears(admission: Date, end: Date): number {
  let years = end.getUTCFullYear() - admission.getUTCFullYear();
  if (addMonths(admission, years * 12) > end) years -= 1;
  return Math.max(0, years);
}

/** Lei 12.506/2011: 30 dias + 3 por ano completo, máximo 90. */
export function proportionalNoticeDays(years: number): number {
  return Math.min(90, 30 + 3 * Math.max(0, Math.trunc(years)));
}

/** Avos de 13º num ano: mês com 15+ dias trabalhados = 1/12. */
export function thirteenthAvos(admission: Date, end: Date, year: number): number {
  let avos = 0;
  for (let m = 0; m < 12; m++) {
    const first = new Date(Date.UTC(year, m, 1));
    const last = new Date(Date.UTC(year, m, daysIn(year, m)));
    const start = admission > first ? admission : first;
    const stop = end < last ? end : last;
    if (stop < start) continue;
    const days = Math.round((stop.getTime() - start.getTime()) / 86400000) + 1;
    if (days >= 15) avos += 1;
  }
  return avos;
}

/** Avos de férias do período aquisitivo em curso (fração ≥ 15 dias = 1 avo). */
export function vacationAvos(admission: Date, end: Date): number {
  const years = fullYears(admission, end);
  const periodStart = addMonths(admission, years * 12);
  let months = 0;
  while (months < 12 && addMonths(periodStart, months + 1) <= addDays(end, 1)) months += 1;
  if (months < 12) {
    const partialStart = addMonths(periodStart, months);
    const remaining = Math.round((end.getTime() - partialStart.getTime()) / 86400000) + 1;
    if (remaining >= 15) months += 1;
  }
  return Math.min(12, months);
}

// ---------- Cálculo ----------
export const terminationCalculator: Calculator<TerminationInput> = {
  id: "rescisao",
  name: "Rescisão",
  status: "available",
  calculate: (input): CalculationResult => {
    const fieldErrors: Record<string, string> = {};
    const admission = parse(input.admissionDate);
    const termination = parse(input.terminationDate);
    if (!(input.grossSalary > 0)) fieldErrors["grossSalary"] = "Informe a última remuneração.";
    if (!admission) fieldErrors["admissionDate"] = "Informe a data de admissão.";
    if (!termination) fieldErrors["terminationDate"] = "Informe a data de desligamento.";
    if (admission && termination && termination < admission) {
      fieldErrors["terminationDate"] = "O desligamento deve ser posterior à admissão.";
    }
    const contractType = input.contractType ?? "indeterminado";
    const fixedTerm = contractType !== "indeterminado";
    let reason = input.reason;
    const contractEnd = input.contractEndDate ? parse(input.contractEndDate) : null;
    if (FIXED_TERM_REASONS.includes(reason) && !fixedTerm) {
      fieldErrors["reason"] = "Modalidade exclusiva de contrato por prazo determinado/experiência.";
    }
    if ((reason === "antecipada-empregador" || reason === "antecipada-empregado") && !input.reciprocalClause) {
      if (!contractEnd) fieldErrors["contractEndDate"] = "Informe a data prevista para o término.";
      else if (termination && contractEnd <= termination) {
        fieldErrors["contractEndDate"] = "O término previsto deve ser posterior ao desligamento.";
      }
    }
    if (Object.keys(fieldErrors).length || !admission || !termination) {
      return { ok: false, reason: "invalid-input", message: "Revise os campos destacados.", fieldErrors };
    }

    // Cláusula assecuratória exercida: princípios do contrato por prazo indeterminado (art. 481).
    const warnings: string[] = [];
    if (input.reciprocalClause && reason === "antecipada-empregador") {
      reason = "sem-justa-causa";
      warnings.push("Cláusula assecuratória exercida: aplicadas as regras da dispensa sem justa causa (art. 481 da CLT).");
    }
    if (input.reciprocalClause && reason === "antecipada-empregado") {
      reason = "pedido-demissao";
      warnings.push("Cláusula assecuratória exercida: aplicadas as regras do pedido de demissão (art. 481 da CLT).");
    }
    const rules = reasonRules(reason);
    if (rules.warning) warnings.push(rules.warning);

    const reference = iso(new Date(Date.UTC(termination.getUTCFullYear(), termination.getUTCMonth(), 1)));
    const salaryCents = toCents(input.grossSalary);
    const averagesCents = Math.max(0, toCents(input.averages ?? 0));
    const remunerationCents = salaryCents + averagesCents;
    const dailyCents = remunerationCents / 30;

    // Tempo de serviço
    const years = fullYears(admission, termination);
    const extraMonths = (() => {
      let m = 0;
      const base = addMonths(admission, years * 12);
      while (addMonths(base, m + 1) <= termination) m += 1;
      return m;
    })();

    // Aviso prévio
    const noticeDaysFull = proportionalNoticeDays(years);
    let noticeDays = 0;
    let noticeCents = 0;
    let projected = termination;
    const noticeMode: NoticeMode =
      rules.notice === "employer" || rules.notice === "employer-half"
        ? (input.noticeMode ?? "indenizado")
        : "nao-devido";
    if ((rules.notice === "employer" || rules.notice === "employer-half") && noticeMode === "indenizado") {
      noticeDays = noticeDaysFull;
      const half = rules.notice === "employer-half";
      noticeCents = Math.round(dailyCents * noticeDays * (half ? 0.5 : 1));
      projected = addDays(termination, noticeDays);
    }
    if (noticeMode === "trabalhado") {
      warnings.push("Aviso trabalhado: os dias de aviso já são remunerados como salário (incluídos no saldo de salário), sem indenização adicional. Redução legal de 2 horas diárias ou 7 dias corridos (art. 488 da CLT) não reduz o salário.");
    }

    // Saldo de salário
    const workedDays = Math.min(30, termination.getUTCDate());
    const saldoCents = Math.round(dailyCents * workedDays);

    // 13º proporcional (motor de 13º), com projeção do aviso
    let thirteenthAvosCount = 0;
    if (rules.thirteenth) {
      for (let y = termination.getUTCFullYear(); y <= projected.getUTCFullYear(); y++) {
        thirteenthAvosCount += thirteenthAvos(admission, projected, y);
      }
    }
    let thirteenthCents = 0;
    let thirteenthInss = 0;
    let thirteenthIrrf = 0;
    const applied: AppliedRuleReference[] = [];
    if (thirteenthAvosCount > 0) {
      const effectiveAvos = Math.min(12, thirteenthAvosCount);
      const t = thirteenthCalculator.calculate(
        {
          grossSalary: fromCents(Math.round(salaryCents * rules.factor)),
          averages: fromCents(Math.round(averagesCents * rules.factor)),
          months: effectiveAvos,
          dependents: input.dependents,
          referenceDate: reference,
        },
        reference,
      );
      if (t.ok) {
        const val = (k: string) => t.values.find((v) => v.key === k)?.value ?? 0;
        thirteenthCents = toCents(val("total.bruto"));
        thirteenthInss = toCents(val("second.inss"));
        thirteenthIrrf = toCents(val("second.irrf"));
      }
    }

    // Férias
    const vestedPeriods = Math.max(0, Math.trunc(input.vestedVacationPeriods ?? 0));
    const doublePeriods = Math.min(vestedPeriods, Math.max(0, Math.trunc(input.doubleVacationPeriods ?? 0)));
    const vestedCents = remunerationCents * (vestedPeriods + doublePeriods);
    const vestedThirdCents = multiplyCents(vestedCents, 1 / 3);
    const vacAvos = rules.proportionalVacation ? vacationAvos(admission, projected) : 0;
    const propCents = Math.round((remunerationCents * vacAvos * rules.factor) / 12);
    const propThirdCents = multiplyCents(propCents, 1 / 3);

    // Art. 479
    let art479Cents = 0;
    if (reason === "antecipada-empregador" && contractEnd) {
      const remaining = Math.round((contractEnd.getTime() - termination.getTime()) / 86400000);
      art479Cents = Math.round(dailyCents * remaining * 0.5);
    }

    // Descontos específicos
    let noticeDiscountCents = 0;
    if (rules.notice === "employee" && input.employeeNotice === "nao-cumprido") {
      noticeDiscountCents = Math.round(dailyCents * 30);
    }
    const art480Cents = reason === "antecipada-empregado" ? Math.max(0, toCents(input.employeeIndemnity ?? 0)) : 0;
    const discounts = (input.discounts ?? []).filter((d) => toCents(d.amount) > 0);
    const otherCents = sumCents(discounts.map((d) => toCents(d.amount)));
    const deductibleCents = sumCents(discounts.filter((d) => d.irrfDeductible).map((d) => toCents(d.amount)));

    // INSS / IRRF do saldo (base mensal), por incidência das rubricas
    const saldoRubric = findRubric("saldo-de-salario");
    const saldoInssBase = saldoRubric?.incidence.inss === false ? 0 : saldoCents;
    const inss = computeInss(fromCents(saldoInssBase), reference);
    if (!inss) return { ok: false, reason: "missing-rule", message: "Sem tabela de INSS para a competência." };
    const irrf = computeIrrf(
      {
        taxableEarnings: fromCents(saldoRubric?.incidence.irrf === false ? 0 : saldoCents),
        inss: inss.total,
        dependents: input.dependents,
        otherLegalDeductions: fromCents(deductibleCents),
      },
      reference,
    );
    if (!irrf) return { ok: false, reason: "missing-rule", message: "Sem tabela de IRRF para a competência." };
    applied.push(ruleReference(inss.rule), ruleReference(irrf.rule));

    // FGTS rescisório (encargo da empresa)
    const noticeFgts = findRubric("aviso-previo-indenizado")?.incidence.fgts !== false;
    const fgtsBaseCents = saldoCents + thirteenthCents + (noticeFgts ? noticeCents : 0);
    const fgts = computeFgts(fromCents(fgtsBaseCents), reference);
    if (!fgts) return { ok: false, reason: "missing-rule", message: "Sem regra de FGTS." };
    applied.push(ruleReference(fgts.rule));
    const fgtsPrevCents = Math.max(0, toCents(input.fgtsPreviousMonth ?? 0));
    const fgtsRescCents = toCents(fgts.amount) + fgtsPrevCents;
    const balanceCents = Math.max(0, toCents(input.fgtsBalance ?? 0));
    const fineCents = multiplyCents(balanceCents, rules.fineRate);

    // Totais
    const grossCents =
      saldoCents + noticeCents + thirteenthCents + vestedCents + vestedThirdCents + propCents + propThirdCents + art479Cents;
    const inssTotal = toCents(inss.total) + thirteenthInss;
    const irrfTotal = toCents(irrf.tax) + thirteenthIrrf;
    const discountsCents = inssTotal + irrfTotal + noticeDiscountCents + art480Cents + otherCents;
    const netCents = grossCents - discountsCents;

    const deadline = addDays(termination, 10);
    if (rules.fineRate > 0 && balanceCents === 0) {
      warnings.push("Informe o saldo/base do FGTS para fins rescisórios para calcular a multa. O valor real depende do histórico de depósitos no FGTS Digital.");
    }
    if (noticeDays && projected.getUTCFullYear() > termination.getUTCFullYear()) {
      warnings.push("A projeção do aviso alcança o ano seguinte; os avos de 13º foram somados e limitados a 12.");
    }
    if (netCents < 0) warnings.push("Os descontos superam as verbas rescisórias.");

    const unemploymentText =
      rules.unemployment === "potencial"
        ? "Potencialmente SIM — depende do cumprimento dos demais requisitos legais"
        : rules.unemployment === "analise"
          ? "Depende de análise do caso"
          : "NÃO";

    const c = (k: string, label: string, cents: number, extra: Partial<CalculationValue> = {}) =>
      ({ key: k, label, value: fromCents(cents), ...extra }) as CalculationValue;

    const values: CalculationValue[] = [
      c("net", "Líquido da rescisão", netCents, { emphasis: true }),
      c("verbas.saldo", `Saldo de salário (${workedDays} dias)`, saldoCents, { sign: "positive" }),
      c("verbas.aviso", noticeDays ? `Aviso prévio indenizado (${noticeDays} dias${rules.notice === "employer-half" ? " ÷ 2" : ""})` : "Aviso prévio", noticeCents, { sign: "positive" }),
      c("verbas.decimo", `13º proporcional (${Math.min(12, thirteenthAvosCount)}/12)`, thirteenthCents, { sign: "positive" }),
      c("verbas.ferias-vencidas", `Férias vencidas (${vestedPeriods} período(s)${doublePeriods ? `, ${doublePeriods} em dobro` : ""})`, vestedCents, { sign: "positive" }),
      c("verbas.terco-vencidas", "1/3 sobre férias vencidas", vestedThirdCents, { sign: "positive" }),
      c("verbas.ferias-proporcionais", `Férias proporcionais (${vacAvos}/12)`, propCents, { sign: "positive" }),
      c("verbas.terco-proporcionais", "1/3 sobre férias proporcionais", propThirdCents, { sign: "positive" }),
      ...(art479Cents ? [c("verbas.art479", "Indenização art. 479 da CLT", art479Cents, { sign: "positive" })] : []),
      c("verbas.total", "Total bruto", grossCents, { emphasis: true }),
      c("descontos.inss", "INSS (saldo + 13º)", inssTotal, { sign: "negative", hint: `Saldo ${formatCurrency(inss.total)} · 13º ${formatCurrency(fromCents(thirteenthInss))}` }),
      c("descontos.irrf", "IRRF (saldo + 13º)", irrfTotal, { sign: "negative", hint: `Saldo ${formatCurrency(irrf.tax)} · 13º ${formatCurrency(fromCents(thirteenthIrrf))}` }),
      ...(noticeDiscountCents ? [c("descontos.aviso", "Aviso prévio não cumprido (30 dias)", noticeDiscountCents, { sign: "negative" })] : []),
      ...(art480Cents ? [c("descontos.art480", "Indenização art. 480 (informada)", art480Cents, { sign: "negative" })] : []),
      c("descontos.outros", "Outros descontos", otherCents, { sign: "negative" }),
      c("descontos.total", "Total de descontos", discountsCents, { sign: "negative", emphasis: true }),
      c("fgts.rescisorio", "FGTS rescisório estimado", fgtsRescCents, { hint: "8% sobre saldo, 13º e aviso indenizado" + (fgtsPrevCents ? " + mês anterior" : "") }),
      c("fgts.base", "Base/saldo do FGTS informado", balanceCents),
      { key: "fgts.percentual", label: "Percentual da multa", value: rules.fineRate, kind: "percent" },
      c("fgts.multa", "Multa rescisória do FGTS", fineCents),
    ];

    const info = {
      reasonLabel: REASON_LABELS[reason],
      terminationDate: iso(termination),
      projectedDate: iso(projected),
      noticeDays,
      deadline: iso(deadline),
      withdrawal: rules.withdrawal,
      unemployment: unemploymentText,
      serviceTime: `${years} ano(s) e ${extraMonths} mês(es)`,
      fineRate: rules.fineRate,
    };

    const steps: CalculationStep[] = [
      {
        label: "Dados",
        children: [
          { label: "Remuneração (salário + médias)", value: fromCents(remunerationCents) },
          { label: "Admissão", expression: formatDate(iso(admission)) },
          { label: "Desligamento", expression: formatDate(iso(termination)) },
          { label: "Modalidade", expression: REASON_LABELS[reason] },
          { label: "Tempo de serviço", expression: info.serviceTime },
          { label: "Aviso proporcional (Lei 12.506/2011)", expression: `30 + 3 × ${years} = ${noticeDaysFull} dias` },
          ...(noticeDays ? [{ label: "Data projetada pelo aviso", expression: formatDate(info.projectedDate) }] : []),
        ],
      },
      {
        label: "Verbas",
        value: fromCents(grossCents),
        children: [
          { label: "Saldo de salário", expression: `${formatCurrency(fromCents(remunerationCents))} ÷ 30 × ${workedDays}`, value: fromCents(saldoCents), note: "Remuneratória: INSS, IRRF e FGTS." },
          { label: "Aviso prévio indenizado", expression: noticeDays ? `÷ 30 × ${noticeDays}${rules.notice === "employer-half" ? " ÷ 2" : ""}` : "não devido/trabalhado", value: fromCents(noticeCents), note: "Indenizatório: sem INSS e IRRF; com FGTS." },
          { label: "13º proporcional (motor do 13º)", expression: `${formatCurrency(fromCents(remunerationCents))}${rules.factor < 1 ? " × 50%" : ""} × ${Math.min(12, thirteenthAvosCount)} ÷ 12`, value: fromCents(thirteenthCents), note: "INSS e IRRF próprios, separados do saldo." },
          { label: "Férias vencidas + 1/3", value: fromCents(vestedCents + vestedThirdCents), note: "Indenizadas: sem INSS, IRRF e FGTS." },
          { label: "Férias proporcionais + 1/3", expression: `÷ 12 × ${vacAvos}`, value: fromCents(propCents + propThirdCents) },
          ...(art479Cents ? [{ label: "Indenização art. 479", expression: "50% da remuneração até o termo", value: fromCents(art479Cents) }] : []),
        ],
      },
      {
        label: "Descontos",
        value: fromCents(discountsCents),
        children: [
          { label: "INSS sobre saldo", value: inss.total },
          { label: "INSS sobre 13º", value: fromCents(thirteenthInss) },
          { label: "IRRF sobre saldo (tabela mensal)", value: irrf.tax },
          { label: "IRRF sobre 13º (tributação exclusiva)", value: fromCents(thirteenthIrrf) },
          ...(noticeDiscountCents ? [{ label: "Aviso não cumprido", value: fromCents(noticeDiscountCents) }] : []),
          ...(art480Cents ? [{ label: "Indenização art. 480", value: fromCents(art480Cents) }] : []),
          { label: "Outros", value: fromCents(otherCents) },
        ],
      },
      {
        label: "FGTS (fora do líquido)",
        children: [
          { label: "FGTS rescisório", expression: `${formatCurrency(fromCents(fgtsBaseCents))} × 8%`, value: fromCents(fgtsRescCents) },
          { label: "Base informada", value: fromCents(balanceCents) },
          { label: "Multa", expression: `${formatCurrency(fromCents(balanceCents))} × ${Math.round(rules.fineRate * 100)}%`, value: fromCents(fineCents) },
        ],
      },
      { label: "Líquido da rescisão", value: fromCents(netCents) },
    ];

    warnings.push(`Prazo para pagamento: até 10 dias corridos do término do contrato (art. 477, §6º, da CLT) — ${formatDate(info.deadline)}.`);

    return {
      ok: true,
      values: [
        ...values,
        { key: "info.json", label: JSON.stringify(info), value: 0 },
      ],
      steps,
      appliedRules: applied,
      warnings,
    };
  },
};

export interface TerminationInfo {
  reasonLabel: string;
  terminationDate: string;
  projectedDate: string;
  noticeDays: number;
  deadline: string;
  withdrawal: string;
  unemployment: string;
  serviceTime: string;
  fineRate: number;
}

export function terminationInfo(result: CalculationResult): TerminationInfo | null {
  if (!result.ok) return null;
  const raw = result.values.find((v) => v.key === "info.json");
  return raw ? (JSON.parse(raw.label) as TerminationInfo) : null;
}
