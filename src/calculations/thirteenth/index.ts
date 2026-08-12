import { notImplemented, type Calculator, type CalculationResult } from "../types";

export interface ThirteenthInput {
  grossSalary: number;
  monthsWorked: number;
  dependents: number;
  installment: "first" | "second" | "full";
}

/** 13º salário — estrutura apenas. */
export const thirteenthCalculator: Calculator<ThirteenthInput> = {
  id: "decimo-terceiro",
  name: "13º salário",
  status: "coming-soon",
  calculate: (): CalculationResult => notImplemented(),
};
