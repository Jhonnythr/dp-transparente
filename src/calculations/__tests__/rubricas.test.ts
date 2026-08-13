import { describe, expect, it } from "vitest";

import { computeAbsence } from "../ausencias";
import { findRubric, searchRubrics } from "../rubricas";
import { computeSalarioFamilia } from "../salario-familia";
import { payrollCalculator, type PayrollInput } from "../salary";

const REF = "2026-01-01";

const base = (patch: Partial<PayrollInput> = {}): PayrollInput => ({
  baseSalary: 3000,
  dependents: 0,
  earnings: [],
  discounts: [],
  referenceDate: REF,
  ...patch,
});

function values(input: PayrollInput) {
  const result = payrollCalculator.calculate(input);
  if (!result.ok) throw new Error(result.message);
  return (key: string) => result.values.find((v) => v.key === key)?.value ?? 0;
}

describe("Salário-família", () => {
  it("0 dependentes não gera benefício", () => {
    expect(computeSalarioFamilia(1500, 0, REF)!.amount).toBe(0);
  });
  it("1 dependente", () => {
    expect(computeSalarioFamilia(1500, 1, REF)!.amount).toBeCloseTo(67.54, 2);
  });
  it("2 dependentes", () => {
    expect(computeSalarioFamilia(1500, 2, REF)!.amount).toBeCloseTo(135.08, 2);
  });
  it("remuneração exatamente no limite mantém o direito", () => {
    const r = computeSalarioFamilia(1980.38, 1, REF)!;
    expect(r.eligible).toBe(true);
    expect(r.amount).toBeCloseTo(67.54, 2);
  });
  it("remuneração acima do limite não gera benefício", () => {
    const r = computeSalarioFamilia(1980.39, 2, REF)!;
    expect(r.eligible).toBe(false);
    expect(r.amount).toBe(0);
  });
  it("valor vem da tabela legal e entra nos proventos sem incidências", () => {
    const value = values(base({ baseSalary: 1500, familyDependents: 2 }));
    expect(value("salario-familia")).toBeCloseTo(135.08, 2);
    expect(value("taxable-gross")).toBeCloseTo(1500, 2);
    expect(value("gross")).toBeCloseTo(1635.08, 2);
    expect(value("inss-base")).toBeCloseTo(1500, 2);
    expect(value("fgts-base")).toBeCloseTo(1500, 2);
  });
  it("dependentes de IRRF e salário-família são independentes", () => {
    const value = values(base({ baseSalary: 1500, dependents: 3, familyDependents: 1 }));
    expect(value("salario-familia")).toBeCloseTo(67.54, 2);
  });
});

describe("Falta e DSR", () => {
  it("1 falta sem DSR", () => {
    const r = computeAbsence(
      { remuneration: 3000, monthlyHours: 220, days: 1, discountDsr: false },
      REF,
    )!;
    expect(r.dayDivisor).toBe(30);
    expect(r.absenceAmount).toBeCloseTo(100, 2);
    expect(r.dsrAmount).toBe(0);
    expect(r.total).toBeCloseTo(100, 2);
  });
  it("1 falta com DSR", () => {
    const r = computeAbsence(
      { remuneration: 3000, monthlyHours: 220, days: 1, discountDsr: true },
      REF,
    )!;
    expect(r.absenceAmount).toBeCloseTo(100, 2);
    expect(r.dsrDays).toBe(1);
    expect(r.dsrAmount).toBeCloseTo(100, 2);
    expect(r.total).toBeCloseTo(200, 2);
  });
  it("2 faltas com DSR", () => {
    const r = computeAbsence(
      { remuneration: 3000, monthlyHours: 220, days: 2, discountDsr: true },
      REF,
    )!;
    expect(r.absenceAmount).toBeCloseTo(200, 2);
    expect(r.dsrAmount).toBeCloseTo(200, 2);
  });
  it("jornada diferente não altera o desconto por dia", () => {
    const a = computeAbsence({ remuneration: 3000, monthlyHours: 220, days: 1, discountDsr: false }, REF)!;
    const b = computeAbsence({ remuneration: 3000, monthlyHours: 180, days: 1, discountDsr: false }, REF)!;
    expect(b.absenceAmount).toBeCloseTo(a.absenceAmount, 2);
    expect(b.monthlyHours).toBe(180);
  });
  it("falta reduz o líquido e aparece separada do DSR", () => {
    const input = base({
      discounts: [
        {
          id: "f1",
          description: "Falta",
          amount: 0,
          irrfDeductible: false,
          rubricId: "falta",
          absence: { days: 1, discountDsr: true },
        },
      ],
    });
    const result = payrollCalculator.calculate(input);
    if (!result.ok) throw new Error(result.message);
    const value = (key: string) => result.values.find((v) => v.key === key)!.value;
    expect(value("other-discounts")).toBeCloseTo(200, 2);
    const totals = result.steps.find((step) => step.label.startsWith("Total de descontos"))!;
    expect(totals.children?.some((child) => child.label === "Falta")).toBe(true);
    expect(totals.children?.some((child) => child.label === "DSR sobre falta")).toBe(true);
  });
});

describe("Biblioteca de rubricas", () => {
  it("pesquisa por parte do nome e sinônimos", () => {
    expect(searchRubrics("earning", "grat").map((r) => r.id)).toContain("gratificacao");
    const horas = searchRubrics("earning", "hora").map((r) => r.id);
    expect(horas).toContain("hora-extra-50");
    expect(horas).toContain("hora-extra-100");
    expect(searchRubrics("discount", "falta").map((r) => r.id)).toContain("dsr-falta");
  });

  it("rubrica com incidência afeta as três bases", () => {
    const gratificacao = findRubric("gratificacao")!;
    const value = values(
      base({
        earnings: [
          {
            id: "g",
            description: gratificacao.name,
            amount: 500,
            inss: gratificacao.incidence.inss,
            irrf: gratificacao.incidence.irrf,
            fgts: gratificacao.incidence.fgts,
            rubricId: gratificacao.id,
          },
        ],
      }),
    );
    expect(value("inss-base")).toBeCloseTo(3500, 2);
    expect(value("fgts-base")).toBeCloseTo(280, 2 - 2);
    expect(value("taxable-gross")).toBeCloseTo(3500, 2);
  });

  it("rubrica sem incidência não afeta as bases", () => {
    const ajuda = findRubric("ajuda-de-custo")!;
    expect(ajuda.incidence).toEqual({ inss: false, irrf: false, fgts: false });
    const value = values(
      base({
        earnings: [
          {
            id: "a",
            description: ajuda.name,
            amount: 400,
            inss: ajuda.incidence.inss,
            irrf: ajuda.incidence.irrf,
            fgts: ajuda.incidence.fgts,
            rubricId: ajuda.id,
          },
        ],
      }),
    );
    expect(value("inss-base")).toBeCloseTo(3000, 2);
    expect(value("fgts-base")).toBeCloseTo(3000, 2);
    expect(value("taxable-gross")).toBeCloseTo(3400, 2);
  });

  it("rubrica personalizada respeita as incidências escolhidas", () => {
    const value = values(
      base({
        earnings: [
          {
            id: "c",
            description: "Rubrica personalizada",
            amount: 1000,
            inss: false,
            irrf: true,
            fgts: false,
            overridden: true,
          },
        ],
      }),
    );
    expect(value("inss-base")).toBeCloseTo(3000, 2);
    expect(value("fgts-base")).toBeCloseTo(3000, 2);
    expect(value("irrf-base")).toBeGreaterThan(0);
  });
});
