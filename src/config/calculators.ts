import type { CalculationStatus } from "@/calculations/types";

export type CalculatorCategory = "Folha" | "Benefícios trabalhistas" | "Empresa";

export interface CalculatorMeta {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  path: string;
  category: CalculatorCategory;
  status: CalculationStatus;
}

/** Single source of truth for navigation, cards and calculator pages. */
export const calculators: CalculatorMeta[] = [
  {
    id: "folha",
    title: "Folha de pagamento",
    shortTitle: "Folha de pagamento",
    description: "Calcule salário bruto, descontos e salário líquido.",
    path: "/folha",
    category: "Folha",
    status: "available",
  },
  {
    id: "liquido-para-bruto",
    title: "Salário líquido → bruto",
    shortTitle: "Líquido → bruto",
    description:
      "Descubra qual salário bruto é necessário para atingir determinado salário líquido.",
    path: "/liquido-para-bruto",
    category: "Folha",
    status: "available",
  },
  {
    id: "ferias",
    title: "Férias",
    shortTitle: "Férias",
    description:
      "Calcule férias, 1/3 constitucional, abono pecuniário, descontos e férias líquidas.",
    path: "/ferias",
    category: "Benefícios trabalhistas",
    status: "available",
  },

  {
    id: "decimo-terceiro",
    title: "13º salário",
    shortTitle: "13º salário",
    description: "Calcule 13º integral ou proporcional, 1ª e 2ª parcelas, INSS, IRRF e o líquido total.",
    path: "/decimo-terceiro",
    category: "Benefícios trabalhistas",
    status: "available",
  },
  {
    id: "custo-funcionario",
    title: "Custo do funcionário",
    shortTitle: "Custo do funcionário",
    description:
      "Veja quanto um funcionário representa de custo mensal e anual para a empresa.",
    path: "/custo-funcionario",
    category: "Empresa",
    status: "available",
  },
  {
    id: "rescisao",
    title: "Rescisão",
    shortTitle: "Rescisão",
    description: "Calcule verbas rescisórias por modalidade, aviso prévio, FGTS, multa e o líquido da rescisão.",
    path: "/rescisao",
    category: "Empresa",
    status: "available",
  },
];

export const calculatorCategories: CalculatorCategory[] = [
  "Folha",
  "Benefícios trabalhistas",
  "Empresa",
];

export function calculatorsByCategory(category: CalculatorCategory): CalculatorMeta[] {
  return calculators.filter((calculator) => calculator.category === category);
}

export function getCalculatorMeta(id: string): CalculatorMeta | undefined {
  return calculators.find((calculator) => calculator.id === id);
}
