import { notImplemented, type Calculator, type CalculationResult } from "../types";

export interface EmployerCostInput {
  grossSalary: number;
  benefits: number;
  includeThirteenth: boolean;
  includeVacation: boolean;
}

/** Custo do funcionário para a empresa — estrutura apenas. */
export const employerCostCalculator: Calculator<EmployerCostInput> = {
  id: "custo-funcionario",
  name: "Custo do funcionário",
  status: "coming-soon",
  calculate: (): CalculationResult => notImplemented(),
};
