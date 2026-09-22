import { describe, expect, it } from "vitest";

import {
  computeEmployerCost,
  defaultCppApplies,
  employerCostCalculator,
  periodBreakdown,
  type EmployerCostInput,
} from "../employer-cost";

const REFERENCE = "2026-01-01";

function baseInput(overrides: Partial<EmployerCostInput> = {}): EmployerCostInput {
  return {
    grossSalary: 3000,
    periodMode: "monthly",
    referenceYear: 2026,
    taxRegime: "lucro-presumido",
    cppApplies: true,
    cppRate: 0.2,
    ratRate: 0.02,
    terceirosRate: 0.058,
    benefits: [],
    otherMonthlyCost: 0,
    referenceDate: REFERENCE,
    ...overrides,
  };
}

function compute(overrides: Partial<EmployerCostInput> = {}) {
  const outcome = computeEmployerCost(baseInput(overrides), REFERENCE);
  if (!outcome.ok) throw new Error("cálculo inválido");
  return outcome.computation;
}

describe("custo do funcionário — teste 1: custo mensal direto", () => {
  const { monthly } = compute();

  it("separa salário, FGTS e encargos patronais", () => {
    expect(monthly.salary).toBe(3000);
    expect(monthly.fgtsSalary).toBe(240);
    expect(monthly.cpp).toBe(600);
    expect(monthly.rat).toBe(60);
    expect(monthly.terceiros).toBe(174);
    expect(monthly.directTotal).toBe(3000 + 240 + 600 + 60 + 174);
  });

  it("provisiona 13º, férias e 1/3 conforme as fórmulas", () => {
    expect(monthly.thirteenth).toBe(250);
    expect(monthly.vacation).toBe(250);
    expect(monthly.vacationThird).toBe(83.33);
  });

  it("mostra o custo além do salário e o percentual de encargos", () => {
    expect(monthly.total).toBeGreaterThan(monthly.directTotal);
    expect(monthly.aboveSalary).toBe(Number((monthly.total - 3000).toFixed(2)));
    expect(monthly.chargesRateOverSalary).toBeCloseTo(monthly.aboveSalary / 3000, 6);
  });
});

describe("custo do funcionário — teste 2: custo anual", () => {
  const { annual, monthly } = compute();

  it("inclui 12 salários, 13º, férias e 1/3", () => {
    expect(annual.salary).toBe(36000);
    expect(annual.thirteenth).toBe(3000);
    expect(annual.vacation).toBe(3000);
    expect(annual.vacationThird).toBe(1000);
  });

  it("inclui FGTS e encargos patronais sobre salário e sobre as provisões", () => {
    expect(annual.fgtsSalary).toBe(2880);
    expect(annual.cpp).toBe(7200);
    expect(annual.rat).toBe(720);
    expect(annual.terceiros).toBe(2088);
    expect(annual.fgtsProvisions).toBe(560);
    expect(annual.patronalProvisions).toBe(Number((7000 * 0.278).toFixed(2)));
  });

  it("equivale a doze meses completos", () => {
    // Diferença apenas de centavos de arredondamento do 1/3 provisionado.
    expect(Math.abs(annual.total - monthly.total * 12)).toBeLessThan(1);
  });
});

describe("custo do funcionário — teste 3: benefícios", () => {
  it("soma R$ 6.000,00 ao ano quando o benefício é integralmente da empresa", () => {
    const withoutBenefit = compute().annual.total;
    const withBenefit = compute({
      benefits: [
        { id: "va", label: "Vale-alimentação", companyAmount: 500, employeeDiscount: 0 },
      ],
    }).annual.total;

    expect(Number((withBenefit - withoutBenefit).toFixed(2))).toBe(6000);
  });

  it("considera apenas a parcela suportada pela empresa", () => {
    const computation = compute({
      benefits: [
        { id: "vt", label: "Vale-transporte", companyAmount: 300, employeeDiscount: 180 },
      ],
    });
    expect(computation.monthly.benefits).toBe(120);
  });
});

describe("custo do funcionário — teste 4: admissão durante o ano", () => {
  const computation = compute({ periodMode: "annual", admissionDate: "2026-07-15" });

  it("não considera doze meses completos", () => {
    expect(computation.period.start).toBe("2026-07-15");
    expect(computation.period.monthsFraction).toBeLessThan(12);
    expect(computation.period.avos).toBe(6);
  });

  it("calcula 13º e férias proporcionais aos avos", () => {
    expect(computation.periodBlock.thirteenth).toBe(1500);
    expect(computation.periodBlock.vacation).toBe(1500);
    expect(computation.periodBlock.vacationThird).toBe(500);
    expect(computation.periodBlock.total).toBeLessThan(computation.annual.total);
  });
});

describe("custo do funcionário — teste 5: período personalizado", () => {
  const computation = compute({
    periodMode: "custom",
    periodStart: "2026-01-01",
    periodEnd: "2026-06-30",
  });

  it("considera apenas o intervalo informado", () => {
    expect(computation.period.monthsFraction).toBe(6);
    expect(computation.period.avos).toBe(6);
    expect(computation.periodBlock.salary).toBe(18000);
    expect(computation.periodBlock.thirteenth).toBe(1500);
    expect(computation.periodBlock.total).toBeCloseTo(computation.annual.total / 2, 2);
  });

  it("média mensal é o total do período dividido pelos meses", () => {
    expect(computation.averageMonthly).toBeCloseTo(computation.periodBlock.total / 6, 2);
  });

  it("recusa data final anterior à inicial", () => {
    const outcome = computeEmployerCost(
      baseInput({ periodMode: "custom", periodStart: "2026-06-30", periodEnd: "2026-01-01" }),
      REFERENCE,
    );
    expect(outcome.ok).toBe(false);
  });
});

describe("custo do funcionário — teste 6: Simples Nacional", () => {
  it("não aplica CPP automaticamente nos anexos I, II, III e V", () => {
    expect(defaultCppApplies("simples", "I")).toBe(false);
    expect(defaultCppApplies("simples", "III")).toBe(false);
    expect(defaultCppApplies("simples", "V")).toBe(false);
    expect(defaultCppApplies("simples", "IV")).toBe(true);
    expect(defaultCppApplies("lucro-presumido")).toBe(true);
  });

  it("zera a CPP mas mantém o FGTS quando a contribuição está no DAS", () => {
    const computation = compute({
      taxRegime: "simples",
      simplesAnexo: "III",
      cppApplies: false,
    });
    expect(computation.monthly.cpp).toBe(0);
    expect(computation.monthly.fgtsSalary).toBe(240);
    expect(computation.warnings.some((each) => each.includes("DAS"))).toBe(true);
  });
});

describe("custo do funcionário — descontos e apresentação", () => {
  it("não soma INSS e IRRF do funcionário ao custo da empresa", () => {
    const computation = compute();
    expect(computation.employeeInss).toBeGreaterThan(0);
    expect(computation.monthly.total).toBeCloseTo(
      computation.monthly.directTotal + computation.monthly.provisionsTotal,
      2,
    );
  });

  it("entrega valores, memória e avisos", () => {
    const result = employerCostCalculator.calculate(baseInput(), REFERENCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.values.some((value) => value.key === "resumo.mensal")).toBe(true);
    expect(result.values.some((value) => value.key === "descontos.inss")).toBe(true);
    expect(result.steps.length).toBeGreaterThan(5);
    expect(result.appliedRules.length).toBeGreaterThan(1);
    expect(result.warnings?.[0]).toContain("estimativa");
  });

  it("exige salário bruto", () => {
    const outcome = computeEmployerCost(baseInput({ grossSalary: 0 }), REFERENCE);
    expect(outcome.ok).toBe(false);
  });
});

describe("periodBreakdown", () => {
  it("conta meses completos e avos", () => {
    expect(periodBreakdown("2026-01-01", "2026-12-31")).toMatchObject({
      monthsFraction: 12,
      avos: 12,
    });
    expect(periodBreakdown("2026-07-15", "2026-07-31").avos).toBe(1);
    expect(periodBreakdown("2026-07-20", "2026-07-31").avos).toBe(0);
  });
});
