import { notImplemented, type Calculator, type CalculationResult } from "../types";

export type TerminationReason =
  | "dispensa-sem-justa-causa"
  | "dispensa-com-justa-causa"
  | "pedido-de-demissao"
  | "acordo-mutuo"
  | "termino-contrato-experiencia";

export interface TerminationInput {
  grossSalary: number;
  admissionDate: string;
  terminationDate: string;
  reason: TerminationReason;
  noticePeriod: "indenizado" | "trabalhado" | "nao-aplicavel";
  dependents: number;
}

/** Rescisão — estrutura apenas. */
export const terminationCalculator: Calculator<TerminationInput> = {
  id: "rescisao",
  name: "Rescisão",
  status: "coming-soon",
  calculate: (): CalculationResult => notImplemented(),
};
