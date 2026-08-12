/**
 * Legal-rules layer.
 *
 * No formula anywhere in the codebase should hardcode alíquotas, limites,
 * salário mínimo or teto. Everything lives here, versioned by vigência, so a
 * new table (e.g. 2027) is just one more record.
 */

export type LegalRuleType =
  | "inss"
  | "irrf"
  | "fgts"
  | "salario-minimo"
  | "salario-familia"
  | "encargos-empresa"
  | "outros";

/** A progressive/step bracket of a table. */
export interface RuleBracket {
  /** Upper limit of the bracket; null means "no ceiling". */
  upTo: number | null;
  /** Decimal rate, e.g. 0.075 for 7,5%. */
  rate: number;
  /** "Parcela a deduzir" (used by IRRF-style tables). */
  deduction?: number;
  label?: string;
}

export interface LegalRule {
  id: string;
  name: string;
  type: LegalRuleType;
  /** ISO yyyy-mm-dd. */
  effectiveFrom: string;
  /** ISO yyyy-mm-dd, or null while still in effect. */
  effectiveTo: string | null;
  brackets?: RuleBracket[];
  /** Ceilings/floors, e.g. { teto: 0, salarioMinimo: 0 }. */
  limits?: Record<string, number>;
  /** Reference values, e.g. deduction per dependent. */
  referenceValues?: Record<string, number>;
  /** Official source (law, portaria) for transparency. */
  source?: string;
  notes?: string;
}
