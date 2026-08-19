import type { LegalRule } from "./types";

/**
 * Parâmetros legais vigentes em 2026.
 *
 * ÚNICO lugar do sistema onde alíquotas, faixas, tetos e deduções aparecem.
 * Para 2027 basta acrescentar novos registros com outra vigência.
 *
 * IMPORTANTE: este módulo exporta DADOS (não usa side-effects de import), para
 * que o bundle de produção nunca possa descartar o registro das tabelas.
 */
export const rules2026: LegalRule[] = [
  /** INSS — empregado, doméstico e avulso, a partir da competência 01/2026. */
  {
    id: "inss-empregado-2026",
    name: "Tabela de contribuição mensal do INSS (2026)",
    type: "inss",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    brackets: [
      { upTo: 1621.0, rate: 0.075, label: "Faixa 1" },
      { upTo: 2902.84, rate: 0.09, label: "Faixa 2" },
      { upTo: 4354.27, rate: 0.12, label: "Faixa 3" },
      { upTo: 8475.55, rate: 0.14, label: "Faixa 4" },
    ],
    limits: {
      /** Teto do salário de contribuição. */
      teto: 8475.55,
      /** Salário mínimo = limite mínimo do salário de contribuição. */
      salarioMinimo: 1621.0,
    },
    referenceValues: {
      /** Contribuinte individual que presta serviço à empresa (pró-labore). */
      aliquotaContribuinteIndividual: 0.11,
    },

    source:
      "https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal",
  },

  /** IRRF — tabela progressiva mensal de 2026 + redução da Lei 15.270/2025. */
  {
    id: "irrf-mensal-2026",
    name: "Tabela progressiva mensal do IRRF (2026)",
    type: "irrf",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    brackets: [
      { upTo: 2428.8, rate: 0, deduction: 0, label: "Isento" },
      { upTo: 2826.65, rate: 0.075, deduction: 182.16, label: "7,5%" },
      { upTo: 3751.05, rate: 0.15, deduction: 394.16, label: "15%" },
      { upTo: 4664.68, rate: 0.225, deduction: 675.49, label: "22,5%" },
      { upTo: null, rate: 0.275, deduction: 908.73, label: "27,5%" },
    ],
    referenceValues: {
      /** Dedução mensal por dependente. */
      dependentDeduction: 189.59,
      /** Desconto simplificado mensal. */
      simplifiedDiscount: 607.2,
      /** Redução: rendimento até o qual o imposto é zerado (limitado ao valor abaixo). */
      reductionFullIncomeLimit: 5000.0,
      reductionFullAmount: 312.89,
      /** Redução decrescente até este rendimento. */
      reductionUpperIncomeLimit: 7350.0,
      reductionLinearBase: 978.62,
      reductionLinearFactor: 0.133145,
    },
    source: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026",
    notes:
      "Redução mensal instituída pela Lei 15.270/2025, aplicada sobre os rendimentos tributáveis sujeitos à incidência mensal.",
  },

  /** FGTS — depósito mensal do empregador. */
  {
    id: "fgts-mensal-2026",
    name: "FGTS — depósito mensal (2026)",
    type: "fgts",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    referenceValues: {
      /** Alíquota do depósito mensal. */
      rate: 0.08,
    },
    source:
      "https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/areas-de-atuacao/fgts",
  },

  /** Salário-família — cota por dependente e limite de remuneração. */
  {
    id: "salario-familia-2026",
    name: "Salário-família (2026)",
    type: "salario-familia",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    limits: {
      /** Limite de remuneração mensal para ter direito ao benefício. */
      remuneracaoLimite: 1980.38,
    },
    referenceValues: {
      /** Cota mensal por dependente. */
      cota: 67.54,
    },
    source:
      "https://www.gov.br/inss/pt-br/direitos-e-deveres/salario-familia/valor-limite-para-direito-ao-salario-familia",
    notes:
      "O direito ao salário-família depende do cumprimento dos requisitos legais (filhos ou equiparados até 14 anos, ou inválidos de qualquer idade) e do limite de remuneração da competência.",
  },

  /**
   * Parâmetros gerais de folha usados em descontos por falta/atraso.
   * Ficam aqui para que nenhum divisor apareça fixo em componentes ou fórmulas.
   */
  {
    id: "parametros-folha-2026",
    name: "Parâmetros gerais de folha (2026)",
    type: "outros",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    referenceValues: {
      /** Divisor de dias do mês para salário mensal (mês comercial). */
      diasMes: 30,
      /** Jornada mensal padrão em horas. */
      jornadaMensalPadrao: 220,
      /** Dias úteis considerados por padrão no mês. */
      diasUteisMes: 25,
      /** Repousos semanais remunerados considerados por padrão no mês. */
      repousosMes: 5,
      /** DSR perdido por cada falta injustificada (uma semana = um repouso). */
      dsrPorFalta: 1,
    },
    source: "https://www.planalto.gov.br/ccivil_03/leis/l0605.htm",
    notes:
      "Lei 605/1949 (repouso semanal remunerado). O desconto do DSR depende da situação concreta e da prática adotada pela empresa.",
  },
];
