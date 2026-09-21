import { rules2024 } from "./2024";
import { rules2025 } from "./2025";
import { rules2026 } from "./2026";
import { rulesEncargosEmpresa } from "./encargos-empresa";
import type { LegalRule, LegalRuleType } from "./types";

/**
 * Registry das regras legais por vigência.
 *
 * As tabelas são importadas como DADOS (import estático), nunca por
 * side-effect: assim o bundle de produção jamais pode descartá-las
 * (`sideEffects: false` no package.json permitiria remover um `import "./2026"`).
 */
export const legalRules: LegalRule[] = [
  ...rules2024,
  ...rules2025,
  ...rules2026,
  ...rulesEncargosEmpresa,
];

export function registerLegalRule(rule: LegalRule): void {
  const index = legalRules.findIndex((existing) => existing.id === rule.id);
  if (index >= 0) legalRules[index] = rule;
  else legalRules.push(rule);
}

function isWithinEffectivePeriod(rule: LegalRule, referenceDate: string): boolean {
  if (referenceDate < rule.effectiveFrom) return false;
  if (rule.effectiveTo && referenceDate > rule.effectiveTo) return false;
  return true;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Returns the rule of a given type in effect at `referenceDate`, or null. */
export function findRule(type: LegalRuleType, referenceDate: string = todayISO()): LegalRule | null {
  const matches = legalRules
    .filter((rule) => rule.type === type && isWithinEffectivePeriod(rule, referenceDate))
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  return matches[0] ?? null;
}

/** Regra por id (usada para parâmetros gerais de folha). */
export function findRuleById(id: string): LegalRule | null {
  return legalRules.find((rule) => rule.id === id) ?? null;
}

export function listRules(type?: LegalRuleType): LegalRule[] {
  return type ? legalRules.filter((rule) => rule.type === type) : [...legalRules];
}

/** Parâmetros gerais de folha vigentes (divisores, dias úteis, repousos). */
export function payrollParameters(referenceDate: string = todayISO()): LegalRule | null {
  return findRule("outros", referenceDate);
}
