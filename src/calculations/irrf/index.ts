import { notImplemented, type Calculator, type CalculationResult } from "../types";

export interface IrrfInput {
  base: number;
  dependents?: number;
}

/** IRRF — estrutura apenas (tabela, faixas e parcela a deduzir virão depois). */
export const irrfCalculator: Calculator<IrrfInput> = {
  id: "irrf",
  name: "IRRF",
  status: "in-development",
  calculate: (): CalculationResult => notImplemented(),
};
