import { describe, expect, it } from "vitest";

import { findRubric } from "../rubricas";
import {
  netToGrossCalculator,
  payrollCalculator,
  type DiscountItem,
  type EarningItem,
  type NetToGrossInput,
  type PayrollInput,
} from "../salary";

const REFERENCE = "2026-01-01";

function payroll(overrides: Partial<PayrollInput>): PayrollInput {
  return {
    baseSalary: 0,
    dependents: 0,
    familyDependents: 0,
    earnings: [],
    discounts: [],
    referenceDate: REFERENCE,
    ...overrides,
  };
}

function netOf(input: PayrollInput): number {
  const result = payrollCalculator.calculate(input, REFERENCE);
  if (!result.ok) throw new Error(result.message);
  return result.values.find((value) => value.key === "net")!.value;
}

function reverse(net: number, overrides: Partial<NetToGrossInput> = {}) {
  const input: NetToGrossInput = {
    netSalary: net,
    dependents: 0,
    familyDependents: 0,
    earnings: [],
    discounts: [],
    referenceDate: REFERENCE,
    ...overrides,
  };
  const result = netToGrossCalculator.calculate(input, REFERENCE);
  if (!result.ok) throw new Error(result.message);
  return {
    base: result.values.find((value) => value.key === "base-salary")!.value,
    netFound: result.values.find((value) => value.key === "net-found")!.value,
    difference: result.values.find((value) => value.key === "net-difference")!.value,
    result,
  };
}

function earning(rubricId: string, amount: number): EarningItem {
  const rubric = findRubric(rubricId)!;
  return {
    id: rubricId,
    description: rubric.name,
    amount,
    inss: rubric.incidence.inss,
    irrf: rubric.incidence.irrf,
    fgts: rubric.incidence.fgts,
    rubricId,
  };
}

function discount(rubricId: string, amount: number): DiscountItem {
  const rubric = findRubric(rubricId)!;
  return {
    id: rubricId,
    description: rubric.name,
    amount,
    irrfDeductible: rubric.incidence.irrfDeductible ?? false,
    rubricId,
  };
}

describe("líquido → bruto (busca binária sobre o motor da folha)", () => {
  const salaries = [1000, 2000, 3000, 5000, 7000, 10000, 15000, 20000];

  for (const baseSalary of salaries) {
    it(`reencontra o bruto de R$ ${baseSalary}`, () => {
      const net = netOf(payroll({ baseSalary }));
      const { base, netFound, difference } = reverse(net);
      expect(Math.abs(base - baseSalary)).toBeLessThanOrEqual(0.0101);
      expect(Math.abs(netFound - net)).toBeLessThanOrEqual(0.0101);
      expect(Math.abs(difference)).toBeLessThanOrEqual(0.0101);
    });
  }

  it("respeita dependentes de IRRF", () => {
    const input = payroll({ baseSalary: 6000, dependents: 2 });
    const net = netOf(input);
    const { base } = reverse(net, { dependents: 2 });
    expect(Math.abs(base - 6000)).toBeLessThanOrEqual(0.0101);
  });

  it("respeita salário-família", () => {
    const input = payroll({ baseSalary: 1800, familyDependents: 2 });
    const net = netOf(input);
    const { base } = reverse(net, { familyDependents: 2 });
    expect(Math.abs(base - 1800)).toBeLessThanOrEqual(0.0101);
  });

  it("respeita gratificação e hora extra", () => {
    const earnings = [earning("gratificacao", 500), earning("hora-extra-50", 300)];
    const net = netOf(payroll({ baseSalary: 4000, earnings }));
    const { base } = reverse(net, { earnings });
    expect(Math.abs(base - 4000)).toBeLessThanOrEqual(0.0101);
  });

  it("respeita plano de saúde e vale-transporte", () => {
    const discounts = [discount("plano-saude", 300), discount("vale-transporte", 120)];
    const net = netOf(payroll({ baseSalary: 5000, discounts }));
    const { base } = reverse(net, { discounts });
    expect(Math.abs(base - 5000)).toBeLessThanOrEqual(0.0101);
  });

  it("respeita falta simples e falta com DSR", () => {
    for (const discountDsr of [false, true]) {
      const discounts: DiscountItem[] = [
        {
          id: "falta",
          description: "Falta",
          amount: 0,
          irrfDeductible: false,
          rubricId: "falta",
          absence: { days: 2, type: "dia", discountDsr },
        },
      ];
      const net = netOf(payroll({ baseSalary: 3000, discounts }));
      const { base } = reverse(net, { discounts });
      expect(Math.abs(base - 3000)).toBeLessThanOrEqual(0.0201);
    }
  });

  it("respeita rubricas personalizadas", () => {
    const earnings: EarningItem[] = [
      {
        id: "custom",
        description: "Prêmio contratual",
        amount: 450,
        inss: true,
        irrf: true,
        fgts: true,
        overridden: true,
      },
    ];
    const net = netOf(payroll({ baseSalary: 7000, earnings }));
    const { base } = reverse(net, { earnings });
    expect(Math.abs(base - 7000)).toBeLessThanOrEqual(0.0101);
  });

  it("recusa líquido zerado", () => {
    const result = netToGrossCalculator.calculate(
      {
        netSalary: 0,
        dependents: 0,
        earnings: [],
        discounts: [],
        referenceDate: REFERENCE,
      },
      REFERENCE,
    );
    expect(result.ok).toBe(false);
  });

  it("expõe memória de cálculo e regras aplicadas", () => {
    const { result } = reverse(3458.5);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.steps[0]?.label).toBe("Busca do salário bruto");
    expect(result.steps.length).toBeGreaterThan(3);
    expect(result.appliedRules.length).toBeGreaterThan(0);
  });
});
