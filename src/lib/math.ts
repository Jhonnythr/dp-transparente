/** Math utilities shared by the calculation engine. Pure, UI-agnostic. */

/** Rounds to `decimals` places using half-up (money-safe enough for payroll). */
export function round(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Rounds to the nearest centavo. */
export function toCents(value: number): number {
  return round(value, 2);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/**
 * Generic progressive-bracket application.
 * Kept intentionally free of any legal parameters — brackets are supplied by
 * the legal-rules layer (see src/calculations/rules).
 */
export function applyProgressiveBrackets(
  base: number,
  brackets: Array<{ upTo: number | null; rate: number }>,
): Array<{ upTo: number | null; rate: number; portion: number; amount: number }> {
  const result: Array<{ upTo: number | null; rate: number; portion: number; amount: number }> = [];
  let previousCeiling = 0;

  for (const bracket of brackets) {
    const ceiling = bracket.upTo ?? Number.POSITIVE_INFINITY;
    const portion = clamp(base - previousCeiling, 0, ceiling - previousCeiling);
    if (portion > 0) {
      result.push({
        upTo: bracket.upTo,
        rate: bracket.rate,
        portion: toCents(portion),
        amount: toCents(portion * bracket.rate),
      });
    }
    previousCeiling = ceiling;
    if (base <= previousCeiling) break;
  }

  return result;
}

/**
 * Numeric solver for reverse calculations (e.g. líquido -> bruto).
 * Structure only; the concrete reverse calculators arrive in a later stage.
 */
export function solveByBisection(
  target: number,
  fn: (candidate: number) => number,
  options: { min?: number; max?: number; tolerance?: number; maxIterations?: number } = {},
): number | null {
  const { min = 0, max = 1_000_000, tolerance = 0.01, maxIterations = 200 } = options;
  let low = min;
  let high = max;

  for (let i = 0; i < maxIterations; i += 1) {
    const middle = (low + high) / 2;
    const value = fn(middle);
    if (Math.abs(value - target) <= tolerance) return toCents(middle);
    if (value < target) low = middle;
    else high = middle;
  }

  return null;
}
