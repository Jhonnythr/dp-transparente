import { describe, expect, it } from "vitest";

import { computeInss } from "../inss";
import { findRubric } from "../rubricas";
import { maxSoldDays, vacationCalculator, type VacationInput } from "../vacation";
import { holidayName, weekdayOf } from "../vacation/feriados";

const REF_2026 = "2026-01-01";

function calc(input: Partial<VacationInput>, reference = REF_2026) {
  const result = vacationCalculator.calculate(
    {
      baseSalary: 3000,
      vacationDays: 30,
      dependents: 0,
      referenceDate: reference,
      ...input,
    },
    reference,
  );
  if (!result.ok) throw new Error(`Cálculo falhou: ${result.message}`);
  return result;
}

const valueOf = (result: ReturnType<typeof calc>, key: string) =>
  result.values.find((value) => value.key === key)?.value;

describe("Férias — bruto", () => {
  it("Teste 1: 30 dias sem abono", () => {
    const result = calc({});
    expect(valueOf(result, "ferias")).toBe(3000);
    expect(valueOf(result, "terco")).toBe(1000);
    expect(valueOf(result, "gross")).toBe(4000);
  });

  it("Teste 2: 20 dias gozados + 10 vendidos", () => {
    const result = calc({ vacationDays: 20, sellVacation: true, soldDays: 10 });
    expect(valueOf(result, "ferias")).toBe(2000);
    expect(valueOf(result, "terco")).toBe(666.67);
    expect(valueOf(result, "abono")).toBe(1000);
    expect(valueOf(result, "terco-abono")).toBe(333.33);
    expect(valueOf(result, "gross")).toBe(4000);
  });

  it("Teste 3: 15 dias", () => {
    const result = calc({ vacationDays: 15 });
    expect(valueOf(result, "ferias")).toBe(1500);
    expect(valueOf(result, "terco")).toBe(500);
    expect(valueOf(result, "gross")).toBe(2000);
  });

  it("Teste 4: média mensal incorporada à base", () => {
    const result = calc({ averages: 500 });
    expect(valueOf(result, "ferias")).toBe(3500);
    expect(valueOf(result, "terco")).toBe(1166.67);
    expect(valueOf(result, "gross")).toBe(4666.67);
  });

  it("férias proporcionais por avos", () => {
    const result = calc({ proportional: true, months: 6 });
    expect(valueOf(result, "ferias")).toBe(1500);
    expect(valueOf(result, "terco")).toBe(500);
  });
});

describe("Férias — líquido, descontos e incidências", () => {
  it("apresenta bruto, descontos e líquido coerentes", () => {
    const result = calc({});
    const gross = valueOf(result, "gross")!;
    const total = valueOf(result, "total-discounts")!;
    const net = valueOf(result, "net")!;
    expect(net).toBeCloseTo(gross - total, 2);
    expect(valueOf(result, "inss")).toBeGreaterThan(0);
    expect(net).toBeLessThan(gross);
  });

  it("Teste 7: abono pecuniário fora das bases de INSS, FGTS e IRRF", () => {
    const result = calc({ vacationDays: 20, sellVacation: true, soldDays: 10 });
    // Base previdenciária = apenas férias gozadas + 1/3 (2000 + 666,67).
    expect(valueOf(result, "inss-base")).toBe(2666.67);
    expect(valueOf(result, "fgts-base")).toBe(2666.67);
    const inss = computeInss(2666.67, REF_2026)!;
    expect(valueOf(result, "inss")).toBe(inss.total);
  });

  it("rubricas de férias vêm da biblioteca com as incidências corretas", () => {
    expect(findRubric("ferias-gozadas")?.incidence).toMatchObject({
      inss: true,
      irrf: true,
      fgts: true,
    });
    expect(findRubric("terco-ferias")?.incidence).toMatchObject({ inss: true, fgts: true });
    expect(findRubric("abono-pecuniario")?.incidence).toMatchObject({
      inss: false,
      irrf: false,
      fgts: false,
    });
    expect(findRubric("terco-abono-pecuniario")?.incidence).toMatchObject({
      inss: false,
      irrf: false,
      fgts: false,
    });
  });

  it("outros descontos reduzem o líquido e a base do IRRF quando dedutíveis", () => {
    const base = calc({ baseSalary: 6000 });
    const withPension = calc({
      baseSalary: 6000,
      discounts: [
        {
          id: "pensao",
          description: "Pensão alimentícia",
          amount: 500,
          irrfDeductible: true,
        },
      ],
    });
    expect(valueOf(withPension, "irrf-base")!).toBeLessThan(valueOf(base, "irrf-base")!);
    expect(valueOf(withPension, "other-discounts")).toBe(500);
    expect(valueOf(withPension, "net")!).toBeLessThan(valueOf(base, "net")!);
  });

  it("Teste 5: dependentes alteram a dedução do IRRF", () => {
    const zero = calc({ baseSalary: 6000, dependents: 0 });
    const one = calc({ baseSalary: 6000, dependents: 1 });
    expect(valueOf(one, "irrf-base")!).toBeLessThan(valueOf(zero, "irrf-base")!);
    expect(valueOf(one, "irrf")!).toBeLessThanOrEqual(valueOf(zero, "irrf")!);
  });
});

describe("Férias — competências históricas", () => {
  it("Teste 6: usa a tabela legal de cada competência", () => {
    const jan2024 = calc({ baseSalary: 3000 }, "2024-01-15");
    const fev2024 = calc({ baseSalary: 3000 }, "2024-02-15");
    const abr2025 = calc({ baseSalary: 3000 }, "2025-04-15");
    const mai2025 = calc({ baseSalary: 3000 }, "2025-05-15");
    const jan2026 = calc({ baseSalary: 3000 }, "2026-01-15");

    expect(jan2024.appliedRules.map((rule) => rule.ruleId)).toContain("inss-empregado-2024");
    expect(mai2025.appliedRules.map((rule) => rule.ruleId)).toContain("inss-empregado-2025");

    expect(jan2026.appliedRules.some((rule) => rule.ruleId.includes("2026"))).toBe(true);

    // Mudanças de IRRF dentro do ano alteram a tabela aplicada.
    expect(jan2024.appliedRules.find((r) => r.ruleId.startsWith("irrf"))!.ruleId).not.toBe(
      fev2024.appliedRules.find((r) => r.ruleId.startsWith("irrf"))!.ruleId,
    );
    expect(abr2025.appliedRules.find((r) => r.ruleId.startsWith("irrf"))!.ruleId).not.toBe(
      mai2025.appliedRules.find((r) => r.ruleId.startsWith("irrf"))!.ruleId,
    );

    // INSS de 2024, 2025 e 2026 usa tabelas diferentes para o mesmo bruto.
    expect(valueOf(jan2024, "inss")).not.toBe(valueOf(mai2025, "inss"));
    expect(valueOf(mai2025, "inss")).not.toBe(valueOf(jan2026, "inss"));
  });
});

describe("Férias — validações", () => {
  const fail = (input: Partial<VacationInput>) => {
    const result = vacationCalculator.calculate(
      { baseSalary: 3000, vacationDays: 30, dependents: 0, referenceDate: REF_2026, ...input },
      REF_2026,
    );
    if (result.ok) throw new Error("Era esperado erro de validação");
    return result;
  };

  it("salário inválido", () => {
    expect(fail({ baseSalary: 0 }).fieldErrors?.["baseSalary"]).toBeTruthy();
  });

  it("dias de férias inválidos", () => {
    expect(fail({ vacationDays: 0 }).fieldErrors?.["vacationDays"]).toBeTruthy();
    expect(fail({ vacationDays: 45 }).fieldErrors?.["vacationDays"]).toBeTruthy();
  });

  it("dias vendidos acima do limite legal", () => {
    expect(maxSoldDays()).toBe(10);
    expect(fail({ sellVacation: true, soldDays: 11 }).fieldErrors?.["soldDays"]).toBeTruthy();
  });

  it("dias vendidos incompatíveis com o período", () => {
    expect(
      fail({ vacationDays: 30, sellVacation: true, soldDays: 10 }).fieldErrors?.["soldDays"],
    ).toBeTruthy();
  });

  it("avisa feriado, folga e prazo de pagamento", () => {
    const holiday = calc({ startDate: "2026-01-01" });
    expect(holiday.warnings?.some((w) => w.includes("feriado"))).toBe(true);
    expect(holidayName("2026-01-01")).toBeTruthy();

    const sunday = calc({ startDate: "2026-03-01" });
    expect(weekdayOf("2026-03-01")).toBe(0);
    expect(sunday.warnings?.some((w) => w.includes("descanso"))).toBe(true);
    expect(sunday.warnings?.some((w) => w.includes("2 dias antes"))).toBe(true);
  });
});

describe("Férias atravessando dois meses", () => {
  it("divide o INSS em 19 + 11 dias (início 13/10/2026)", () => {
    const ref = "2026-10-01";
    const result = calc(
      { baseSalary: 2957.64, averages: 1830.81, startDate: "2026-10-13" },
      ref,
    );
    const base = 4788.45 + 1596.15;
    const first = Math.round((base * 100 * 19) / 30) / 100;
    const expected =
      computeInss(first, ref)!.total + computeInss(Number((base - first).toFixed(2)), "2026-11-01")!.total;
    expect(valueOf(result, "inss")).toBeCloseTo(expected, 2);
    expect(valueOf(result, "inss")!).toBeLessThan(695.37);
  });
});
