/**
 * Aritmética monetária centralizada.
 *
 * Toda operação de dinheiro do motor de cálculo passa por aqui: os valores são
 * convertidos para centavos (inteiros) antes de somar/multiplicar, evitando os
 * erros de ponto flutuante do JavaScript. Nenhum outro arquivo deve arredondar
 * dinheiro por conta própria.
 */

/** Reais -> centavos (inteiro, arredondamento half-up). */
export function toCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100 + (value >= 0 ? 1e-6 : -1e-6));
}

/** Centavos -> reais com duas casas. */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/** Normaliza um valor monetário para duas casas decimais (half-up). */
export function money(value: number): number {
  return fromCents(toCents(value));
}

/** Multiplica um valor monetário por uma alíquota, devolvendo centavos inteiros. */
export function multiplyCents(cents: number, rate: number): number {
  const result = cents * rate;
  return Math.round(result + (result >= 0 ? 1e-6 : -1e-6));
}

export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Soma valores em reais com segurança (via centavos). */
export function sumMoney(values: number[]): number {
  return fromCents(sumCents(values.map(toCents)));
}

export function clampCents(cents: number, min: number, max: number): number {
  return Math.min(Math.max(cents, min), max);
}
