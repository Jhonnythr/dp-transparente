/**
 * Biblioteca de rubricas do CalculaDP.
 *
 * Camada de DADOS/REGRAS: nenhuma incidência, natureza ou parâmetro de rubrica
 * deve aparecer dentro de componentes React. A interface apenas consome o que
 * está registrado aqui.
 *
 * A classificação toma como referência a documentação oficial do eSocial
 * (Tabela 03 — Natureza das Rubricas da Folha de Pagamento e códigos de
 * incidência de INSS/IRRF/FGTS). Como a incidência pode variar conforme a
 * natureza específica da verba e a situação do trabalhador, cada rubrica guarda
 * a fonte utilizada e a vigência das regras aplicadas.
 */

export type RubricKind = "earning" | "discount";

export type RubricCategory =
  | "salarial"
  | "adicional"
  | "horas"
  | "variavel"
  | "tempo-de-servico"
  | "beneficio"
  | "outros"
  | "ausencia"
  | "beneficio-desconto"
  | "judicial"
  | "financeiro"
  | "sindical";

/** Tipos de cálculo automático suportados (ou preparados) pela biblioteca. */
export type RubricComputationType = "manual" | "falta-dias" | "atraso-horas";

export interface RubricIncidence {
  inss: boolean;
  irrf: boolean;
  fgts: boolean;
  /** Para descontos: reduz a base de cálculo do IRRF. */
  irrfDeductible?: boolean;
}

export interface RubricDefinition {
  id: string;
  name: string;
  description: string;
  kind: RubricKind;
  category: RubricCategory;
  /** Sinônimos aceitos na busca ("hora extra", "he", "atestado"...). */
  synonyms?: string[];
  /** Natureza da rubrica na Tabela 03 do eSocial, quando aplicável. */
  esocialNature?: string;
  incidence: RubricIncidence;
  /** Possui cálculo automático (o usuário informa a ocorrência, não o valor). */
  automatic: boolean;
  computation: RubricComputationType;
  /** Parâmetros necessários para o cálculo automático. */
  parameters?: string[];
  /** Explicação simples exibida em "Ver incidências". */
  incidenceNote?: string;
  /** Fonte/referência da classificação. */
  source?: string;
  sourceLabel?: string;
  /** Vigência das regras de incidência (ISO yyyy-mm-dd). */
  startDate: string;
  endDate: string | null;
  /** Rubrica ainda não calculável (mostrada como "Em breve"). */
  status?: "available" | "coming-soon";
}
