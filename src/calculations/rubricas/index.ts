export * from "./types";
export * from "./library";

import { discountRubrics, earningRubrics, rubricLibrary } from "./library";
import type { RubricDefinition, RubricKind } from "./types";

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isEffective(rubric: RubricDefinition, referenceDate: string): boolean {
  if (referenceDate < rubric.startDate) return false;
  if (rubric.endDate && referenceDate > rubric.endDate) return false;
  return true;
}

export function findRubric(id: string): RubricDefinition | null {
  return rubricLibrary.find((rubric) => rubric.id === id) ?? null;
}

export function listRubrics(kind: RubricKind, referenceDate?: string): RubricDefinition[] {
  const source = kind === "earning" ? earningRubrics : discountRubrics;
  return referenceDate ? source.filter((rubric) => isEffective(rubric, referenceDate)) : [...source];
}

/** Busca por nome, parte do nome ou sinônimos simples. */
export function searchRubrics(
  kind: RubricKind,
  query: string,
  referenceDate?: string,
): RubricDefinition[] {
  const list = listRubrics(kind, referenceDate);
  const term = normalize(query);
  if (!term) return list;

  return list
    .map((rubric) => {
      const name = normalize(rubric.name);
      const synonyms = (rubric.synonyms ?? []).map(normalize);
      const description = normalize(rubric.description);

      let score = -1;
      if (name.startsWith(term)) score = 0;
      else if (name.includes(term)) score = 1;
      else if (synonyms.some((synonym) => synonym.includes(term))) score = 2;
      else if (description.includes(term)) score = 3;

      return { rubric, score };
    })
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => a.score - b.score || a.rubric.name.localeCompare(b.rubric.name))
    .map((entry) => entry.rubric);
}

/** Lista curta de incidências para exibição ("INSS · IRRF · FGTS"). */
export function incidenceLabels(incidence: {
  inss: boolean;
  irrf: boolean;
  fgts: boolean;
}): string[] {
  const labels: string[] = [];
  if (incidence.inss) labels.push("INSS");
  if (incidence.irrf) labels.push("IRRF");
  if (incidence.fgts) labels.push("FGTS");
  return labels;
}
