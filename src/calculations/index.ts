import { employerCostCalculator } from "./employer-cost";
import { fgtsCalculator } from "./fgts";
import { inssCalculator } from "./inss";
import { irrfCalculator } from "./irrf";
import { netToGrossCalculator, payrollCalculator } from "./salary";
import { terminationCalculator } from "./termination";
import { thirteenthCalculator } from "./thirteenth";
import type { Calculator } from "./types";
import { vacationCalculator } from "./vacation";

export * from "./types";
export * from "./rules";

/** Central registry — the UI resolves calculators by id, never by import. */
export const calculatorRegistry = {
  folha: payrollCalculator,
  "liquido-para-bruto": netToGrossCalculator,
  ferias: vacationCalculator,
  "decimo-terceiro": thirteenthCalculator,
  "custo-funcionario": employerCostCalculator,
  rescisao: terminationCalculator,
  inss: inssCalculator,
  irrf: irrfCalculator,
  fgts: fgtsCalculator,
} satisfies Record<string, Calculator<never>>;

export type CalculatorId = keyof typeof calculatorRegistry;

export function getCalculator(id: CalculatorId) {
  return calculatorRegistry[id];
}
