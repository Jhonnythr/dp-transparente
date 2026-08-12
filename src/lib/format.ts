/** Brazilian formatting helpers (pt-BR). */

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const decimalFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 1234.56 -> "R$ 1.234,56" */
export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return currencyFormatter.format(value);
}

/** 1234.56 -> "1.234,56" */
export function formatDecimal(value: number, fractionDigits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/** 0.075 -> "7,5%" */
export function formatPercent(rate: number, fractionDigits = 2): string {
  if (!Number.isFinite(rate)) return "—";
  return `${formatDecimal(rate * 100, fractionDigits)}%`;
}

export function formatDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

/** Digits typed by the user -> numeric value in reais (centavos-first input). */
export function parseCurrencyInput(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  return Number(digits) / 100;
}

/** Numeric value -> masked string for a currency input (no "R$" prefix). */
export function maskCurrencyInput(value: number): string {
  return decimalFormatter.format(Number.isFinite(value) ? value : 0);
}

/** "1.234,56" -> 1234.56 */
export function parseDecimalInput(raw: string): number {
  const normalized = raw.replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}
