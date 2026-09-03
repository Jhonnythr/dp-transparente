/**
 * Feriados nacionais (Lei 662/1949, Lei 6.802/1980, Lei 14.759/2023) e os
 * pontos facultativos/feriados móveis derivados da Páscoa. Camada de DADOS:
 * nenhuma data é fixada em componentes React.
 */

const FIXED_HOLIDAYS: Array<{ month: number; day: number; name: string }> = [
  { month: 1, day: 1, name: "Confraternização Universal" },
  { month: 4, day: 21, name: "Tiradentes" },
  { month: 5, day: 1, name: "Dia do Trabalho" },
  { month: 9, day: 7, name: "Independência do Brasil" },
  { month: 10, day: 12, name: "Nossa Senhora Aparecida" },
  { month: 11, day: 2, name: "Finados" },
  { month: 11, day: 15, name: "Proclamação da República" },
  { month: 11, day: 20, name: "Consciência Negra" },
  { month: 12, day: 25, name: "Natal" },
];

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shift(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** Feriados nacionais do ano informado (fixos + móveis). */
export function nationalHolidays(year: number): Array<{ date: string; name: string }> {
  const easter = easterSunday(year);
  const movable = [
    { date: iso(shift(easter, -48)), name: "Carnaval" },
    { date: iso(shift(easter, -47)), name: "Carnaval" },
    { date: iso(shift(easter, -2)), name: "Sexta-feira Santa" },
    { date: iso(shift(easter, 60)), name: "Corpus Christi" },
  ];

  const fixed = FIXED_HOLIDAYS.map((item) => ({
    date: `${year}-${String(item.month).padStart(2, "0")}-${String(item.day).padStart(2, "0")}`,
    name: item.name,
  }));

  return [...fixed, ...movable].sort((a, b) => a.date.localeCompare(b.date));
}

/** Retorna o nome do feriado nacional na data ISO, ou null. */
export function holidayName(isoDate: string): string | null {
  const year = Number(isoDate.slice(0, 4));
  if (!Number.isFinite(year)) return null;
  return nationalHolidays(year).find((item) => item.date === isoDate)?.name ?? null;
}

/** 0 = domingo ... 6 = sábado (sem influência de fuso). */
export function weekdayOf(isoDate: string): number | null {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((value) => !Number.isFinite(value))) return null;
  return new Date(Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!)).getUTCDay();
}

export const WEEKDAY_NAMES = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
] as const;

/** Data ISO deslocada em dias (usada para o prazo de pagamento). */
export function addDaysISO(isoDate: string, days: number): string | null {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((value) => !Number.isFinite(value))) return null;
  const date = new Date(Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!));
  return iso(shift(date, days));
}
