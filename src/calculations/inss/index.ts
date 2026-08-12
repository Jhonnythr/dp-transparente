import { notImplemented, type Calculator, type CalculationResult } from "../types";

export interface InssInput {
  /** Base de cálculo do INSS. */
  base: number;
}

/**
 * INSS — estrutura apenas. A tabela progressiva vigente será registrada em
 * src/calculations/rules e consumida aqui em uma etapa posterior.
 */
export const inssCalculator: Calculator<InssInput> = {
  id: "inss",
  name: "INSS",
  status: "in-development",
  calculate: (): CalculationResult => notImplemented(),
};
