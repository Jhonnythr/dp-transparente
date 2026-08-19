import type { LegalRule } from "./types";

/**
 * Parâmetros legais vigentes em 2024 (competências históricas).
 *
 * Nenhuma alíquota, faixa, teto ou dedução aparece fora desta camada.
 * As vigências são por DATA (ano + mês), porque houve mudança de tabela do
 * IRRF em fevereiro/2024.
 */
export const rules2024: LegalRule[] = [
  /** INSS — empregado, doméstico e avulso, competências de 2024. */
  {
    id: "inss-empregado-2024",
    name: "Tabela de contribuição mensal do INSS (2024)",
    type: "inss",
    effectiveFrom: "2024-01-01",
    effectiveTo: "2024-12-31",
    brackets: [
      { upTo: 1412.0, rate: 0.075, label: "Faixa 1" },
      { upTo: 2666.68, rate: 0.09, label: "Faixa 2" },
      { upTo: 4000.03, rate: 0.12, label: "Faixa 3" },
      { upTo: 7786.02, rate: 0.14, label: "Faixa 4" },
    ],
    limits: {
      teto: 7786.02,
      /** Salário mínimo = limite mínimo do salário de contribuição. */
      salarioMinimo: 1412.0,
    },
    referenceValues: {
      /** Contribuinte individual que presta serviço à empresa. */
      aliquotaContribuinteIndividual: 0.11,
    },
    source:
      "https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal",
  },

  /** IRRF — janeiro/2024 (tabela vigente desde maio/2023). */
  {
    id: "irrf-mensal-2024-01",
    name: "Tabela progressiva mensal do IRRF (janeiro/2024)",
    type: "irrf",
    effectiveFrom: "2024-01-01",
    effectiveTo: "2024-01-31",
    brackets: [
      { upTo: 2112.0, rate: 0, deduction: 0, label: "Isento" },
      { upTo: 2826.65, rate: 0.075, deduction: 158.4, label: "7,5%" },
      { upTo: 3751.05, rate: 0.15, deduction: 370.4, label: "15%" },
      { upTo: 4664.68, rate: 0.225, deduction: 651.73, label: "22,5%" },
      { upTo: null, rate: 0.275, deduction: 884.96, label: "27,5%" },
    ],
    referenceValues: {
      dependentDeduction: 189.59,
      simplifiedDiscount: 564.8,
    },
    source: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas",
  },

  /** IRRF — de fevereiro a dezembro/2024 (MP 1.206/2024). */
  {
    id: "irrf-mensal-2024-02",
    name: "Tabela progressiva mensal do IRRF (fevereiro a dezembro/2024)",
    type: "irrf",
    effectiveFrom: "2024-02-01",
    effectiveTo: "2024-12-31",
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

  {
    id: "fgts-mensal-2024",
    name: "FGTS — depósito mensal (2024)",
    type: "fgts",
    effectiveFrom: "2024-01-01",
    effectiveTo: "2024-12-31",
    referenceValues: { rate: 0.08 },
    source:
      "https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/areas-de-atuacao/fgts",
  },

  {
    id: "salario-familia-2024",
    name: "Salário-família (2024)",
    type: "salario-familia",
    effectiveFrom: "2024-01-01",
    effectiveTo: "2024-12-31",
    limits: { remuneracaoLimite: 1819.26 },
    referenceValues: { cota: 62.04 },
    source:
      "https://www.gov.br/inss/pt-br/direitos-e-deveres/salario-familia/valor-limite-para-direito-ao-salario-familia",
  },

  {
    id: "parametros-folha-2024",
    name: "Parâmetros gerais de folha (2024)",
    type: "outros",
    effectiveFrom: "2024-01-01",
    effectiveTo: "2024-12-31",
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
