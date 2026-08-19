import type { LegalRule } from "./types";

/**
 * Parâmetros legais vigentes em 2025 (competências históricas).
 *
 * Vigências por DATA (ano + mês): a tabela do IRRF mudou em maio/2025
 * (Lei 15.191/2025 / MP 1.294/2025), então existem duas regras no mesmo ano.
 *
 * As regras de redução/isenção do IRRF de 2026 (Lei 15.270/2025) NÃO se
 * aplicam a 2025 e por isso não constam destes registros.
 */
export const rules2025: LegalRule[] = [
  /** INSS — empregado, doméstico e avulso, competências de 2025. */
  {
    id: "inss-empregado-2025",
    name: "Tabela de contribuição mensal do INSS (2025)",
    type: "inss",
    effectiveFrom: "2025-01-01",
    effectiveTo: "2025-12-31",
    brackets: [
      { upTo: 1518.0, rate: 0.075, label: "Faixa 1" },
      { upTo: 2793.88, rate: 0.09, label: "Faixa 2" },
      { upTo: 4190.83, rate: 0.12, label: "Faixa 3" },
      { upTo: 8157.41, rate: 0.14, label: "Faixa 4" },
    ],
    limits: {
      teto: 8157.41,
      salarioMinimo: 1518.0,
    },
    referenceValues: {
      aliquotaContribuinteIndividual: 0.11,
    },
    source:
      "https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal",
  },

  /** IRRF — janeiro a abril/2025. */
  {
    id: "irrf-mensal-2025-01",
    name: "Tabela progressiva mensal do IRRF (janeiro a abril/2025)",
    type: "irrf",
    effectiveFrom: "2025-01-01",
    effectiveTo: "2025-04-30",
    brackets: [
      { upTo: 2259.2, rate: 0, deduction: 0, label: "Isento" },
      { upTo: 2826.65, rate: 0.075, deduction: 169.44, label: "7,5%" },
      { upTo: 3751.05, rate: 0.15, deduction: 381.44, label: "15%" },
      { upTo: 4664.68, rate: 0.225, deduction: 662.77, label: "22,5%" },
      { upTo: null, rate: 0.275, deduction: 896.0, label: "27,5%" },
    ],
    referenceValues: {
      dependentDeduction: 189.59,
      simplifiedDiscount: 564.8,
    },
    source: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas",
  },

  /** IRRF — maio a dezembro/2025. */
  {
    id: "irrf-mensal-2025-05",
    name: "Tabela progressiva mensal do IRRF (maio a dezembro/2025)",
    type: "irrf",
    effectiveFrom: "2025-05-01",
    effectiveTo: "2025-12-31",
    brackets: [
      { upTo: 2428.8, rate: 0, deduction: 0, label: "Isento" },
      { upTo: 2826.65, rate: 0.075, deduction: 182.16, label: "7,5%" },
      { upTo: 3751.05, rate: 0.15, deduction: 394.16, label: "15%" },
      { upTo: 4664.68, rate: 0.225, deduction: 675.49, label: "22,5%" },
      { upTo: null, rate: 0.275, deduction: 908.73, label: "27,5%" },
    ],
    referenceValues: {
      dependentDeduction: 189.59,
      simplifiedDiscount: 607.2,
    },
    source: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas",
  },

  {
    id: "fgts-mensal-2025",
    name: "FGTS — depósito mensal (2025)",
    type: "fgts",
    effectiveFrom: "2025-01-01",
    effectiveTo: "2025-12-31",
    referenceValues: { rate: 0.08 },
    source:
      "https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/areas-de-atuacao/fgts",
  },

  {
    id: "salario-familia-2025",
    name: "Salário-família (2025)",
    type: "salario-familia",
    effectiveFrom: "2025-01-01",
    effectiveTo: "2025-12-31",
    limits: { remuneracaoLimite: 1906.04 },
    referenceValues: { cota: 65.0 },
    source:
      "https://www.gov.br/inss/pt-br/direitos-e-deveres/salario-familia/valor-limite-para-direito-ao-salario-familia",
  },

  {
    id: "parametros-folha-2025",
    name: "Parâmetros gerais de folha (2025)",
    type: "outros",
    effectiveFrom: "2025-01-01",
    effectiveTo: "2025-12-31",
    referenceValues: {
      diasMes: 30,
      jornadaMensalPadrao: 220,
      diasUteisMes: 25,
      repousosMes: 5,
      dsrPorFalta: 1,
    },
    source: "https://www.planalto.gov.br/ccivil_03/leis/l0605.htm",
  },
];
