import { notImplemented, type Calculator, type CalculationResult } from "../types";

/** Entrada da folha de pagamento (salário bruto -> líquido). */
export interface PayrollInput {
  grossSalary: number;
  dependents: number;
  otherEarnings: number;
  otherDeductions: number;
  transportVoucherDiscount: boolean;
  referenceDate?: string;
}

/** Entrada do cálculo reverso (salário líquido -> bruto). */
export interface NetToGrossInput {
  netSalary: number;
  dependents: number;
  referenceDate?: string;
}

/** Folha de pagamento — estrutura apenas. */
export const payrollCalculator: Calculator<PayrollInput> = {
  id: "folha",
  name: "Folha de pagamento",
  status: "in-development",
  calculate: (): CalculationResult => notImplemented(),
};

/** Cálculo reverso — estrutura apenas (usará solveByBisection). */
export const netToGrossCalculator: Calculator<NetToGrossInput> = {
  id: "liquido-para-bruto",
  name: "Salário líquido → bruto",
  status: "in-development",
  calculate: (): CalculationResult => notImplemented(),
};
