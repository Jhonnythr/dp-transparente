/**
 * Contracts of the CalculaDP calculation engine.
 *
 * Flow: UI -> input -> calculator -> CalculationResult (valores + memória) -> UI
 * The UI never contains payroll formulas; it only renders what a calculator returns.
 */

export type CalculationStatus = "available" | "in-development" | "coming-soon";

/** A single line of the "memória de cálculo" shown to the user. */
export interface CalculationStep {
  /** Short label, e.g. "Base de INSS". */
  label: string;
  /** Human-readable expression, e.g. "R$ 1.412,00 × 7,5%". */
  expression?: string;
  /** Resulting numeric value of the step, when it produces one. */
  value?: number;
  /** Optional explanation / legal note. */
  note?: string;
  /** Nested sub-steps (e.g. INSS brackets). */
  children?: CalculationStep[];
}

/** A named output value of a calculation. */
export interface CalculationValue {
  key: string;
  label: string;
  value: number;
  kind?: "currency" | "percent" | "number";
  /** Highlights the value as the main result. */
  emphasis?: boolean;
  /** Marks discounts / negative amounts for presentation. */
  sign?: "positive" | "negative" | "neutral";
  hint?: string;
}

/** Identifies which legal rule set produced a result. */
export interface AppliedRuleReference {
  ruleId: string;
  name: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  source?: string;
}

export interface CalculationSuccess {
  ok: true;
  values: CalculationValue[];
  steps: CalculationStep[];
  appliedRules: AppliedRuleReference[];
  warnings?: string[];
}

export interface CalculationFailure {
  ok: false;
  /** "not-implemented" is the expected state during the foundation stage. */
  reason: "not-implemented" | "invalid-input" | "missing-rule";
  message: string;
  fieldErrors?: Record<string, string>;
}

export type CalculationResult = CalculationSuccess | CalculationFailure;

/** Every calculator implements this shape, so the UI stays generic. */
export interface Calculator<Input, Output extends CalculationResult = CalculationResult> {
  id: string;
  name: string;
  status: CalculationStatus;
  /** Reference date used to select the legal rules in effect (ISO yyyy-mm-dd). */
  calculate: (input: Input, referenceDate?: string) => Output;
}

export const NOT_IMPLEMENTED_MESSAGE = "Este cálculo ainda está em desenvolvimento.";

export function notImplemented(message = NOT_IMPLEMENTED_MESSAGE): CalculationFailure {
  return { ok: false, reason: "not-implemented", message };
}
