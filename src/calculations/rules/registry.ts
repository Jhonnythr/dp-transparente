import type { LegalRule, LegalRuleType } from "./types";

/**
 * Registry of legal rules by vigência.
 *
 * Intentionally EMPTY in this foundation stage — no invented alíquotas or
 * limites. Later stages register real tables here (one entry per vigência).
 */
export const legalRules: LegalRule[] = [];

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

export function listRules(type?: LegalRuleType): LegalRule[] {
  return type ? legalRules.filter((rule) => rule.type === type) : [...legalRules];
}
