import type { LegalRule } from "./types";

/**
 * Encargos previdenciários patronais — referências gerais.
 *
 * Aqui ficam apenas as REFERÊNCIAS oficiais (contribuição patronal de 20% e as
 * alíquotas de RAT de 1%, 2% e 3%). Nada é aplicado automaticamente: a
 * calculadora de custo permite que o usuário confirme ou substitua cada
 * percentual, porque regime tributário, atividade, CNAE, FAP e terceiros
 * variam de empresa para empresa.
 */
export const rulesEncargosEmpresa: LegalRule[] = [
  {
    id: "encargos-patronais-referencia",
    name: "Encargos previdenciários patronais (referência)",
    type: "encargos-empresa",
    effectiveFrom: "2024-01-01",
    effectiveTo: null,
    referenceValues: {
      /** Contribuição previdenciária patronal — empresas em geral. */
      cpp: 0.2,
      /** RAT — risco leve. */
      ratLeve: 0.01,
      /** RAT — risco médio. */
      ratMedio: 0.02,
      /** RAT — risco grave. */
      ratGrave: 0.03,
    },
    source:
      "https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/declaracoes-e-demonstrativos/gfip-sefip/aliquotas",
    notes:
      "A contribuição patronal de 20% e o RAT de 1%, 2% ou 3% valem para empresas em geral. Existem regimes e atividades com tratamento próprio (por exemplo, anexos do Simples Nacional, desoneração e entidades específicas), por isso os percentuais são configuráveis. O percentual de terceiros/outras entidades depende do enquadramento e deve ser informado pelo usuário.",
  },
];
