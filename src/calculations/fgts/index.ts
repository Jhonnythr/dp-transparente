import { notImplemented, type Calculator, type CalculationResult } from "../types";

export interface FgtsInput {
  base: number;
}

/** FGTS — estrutura apenas. */
export const fgtsCalculator: Calculator<FgtsInput> = {
  id: "fgts",
  name: "FGTS",
  status: "in-development",
  calculate: (): CalculationResult => notImplemented(),
};
