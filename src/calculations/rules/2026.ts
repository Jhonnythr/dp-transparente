import { registerLegalRule } from "./registry";

/**
 * Parâmetros legais vigentes em 2026.
 *
 * ÚNICO lugar do sistema onde alíquotas, faixas, tetos e deduções aparecem.
 * Para 2027 basta registrar novos registros com outra vigência.
 */

/** INSS — empregado, doméstico e avulso, a partir da competência 01/2026. */
registerLegalRule({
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
  },
  source:
    "https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal",
});

/** IRRF — tabela progressiva mensal de 2026 + redução da Lei 15.270/2025. */
registerLegalRule({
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
});

/** FGTS — depósito mensal do empregador. */
registerLegalRule({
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
});
