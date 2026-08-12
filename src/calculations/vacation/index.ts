import { notImplemented, type Calculator, type CalculationResult } from "../types";

export interface VacationInput {
  grossSalary: number;
  vacationDays: number;
  sellDays: number;
  advanceThirteenth: boolean;
  dependents: number;
}

/** Férias + 1/3 constitucional — estrutura apenas. */
export const vacationCalculator: Calculator<VacationInput> = {
  id: "ferias",
  name: "Férias",
  status: "coming-soon",
  calculate: (): CalculationResult => notImplemented(),
};
