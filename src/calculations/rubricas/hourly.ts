/**
 * Proventos calculados a partir de horas (HH:MM).
 *
 * valor = (salário base ÷ jornada mensal) × horas × fator da rubrica
 * - Hora extra 50%: 1,5 (art. 7º, XVI, CF)
 * - Hora extra 100%: 2,0
 * - Hora extra noturna: 1,2 (adicional noturno de 20%, art. 73 CLT) × 1,5 = 1,8
 * - Adicional noturno: 0,2 (somente o adicional sobre a hora normal)
 */
import { fromCents, toCents } from "@/lib/money";

export const HOURLY_RUBRIC_FACTORS: Record<string, { factor: number; rule: string }> = {
  "hora-extra-50": { factor: 1.5, rule: "hora normal + 50%" },
  "hora-extra-100": { factor: 2, rule: "hora normal + 100%" },
  "hora-extra-noturna": { factor: 1.8, rule: "hora normal × 1,2 (noturno) × 1,5 (extra)" },
  "adicional-noturno": { factor: 0.2, rule: "20% da hora normal" },
};

export function isHourlyRubric(rubricId?: string): boolean {
  return !!rubricId && rubricId in HOURLY_RUBRIC_FACTORS;
}

/** "23:25" -> 23,4166... horas; aceita também "23" ou "23,5". Inválido -> null. */
export function parseHoursInput(raw: string | undefined): number | null {
  if (!raw) return null;
  const text = raw.trim();
  const hhmm = /^(\d{1,4}):([0-5]\d)$/.exec(text);
  if (hhmm) return Number(hhmm[1]) + Number(hhmm[2]) / 60;
  if (/^\d{1,4}([.,]\d+)?$/.test(text)) return Number(text.replace(",", "."));
  return null;
}

export function computeHourlyAmount(
  rubricId: string,
  hoursText: string | undefined,
  baseSalary: number,
  monthlyHours: number,
): number | null {
  const config = HOURLY_RUBRIC_FACTORS[rubricId];
  const hours = parseHoursInput(hoursText);
  if (!config || hours === null || !(monthlyHours > 0)) return null;
  const minutes = Math.round(hours * 60);
  return fromCents(
    Math.round((toCents(baseSalary) * minutes * config.factor) / (monthlyHours * 60)),
  );
}
