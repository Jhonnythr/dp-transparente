import { describe, expect, it } from "vitest";

import { computeInss, computeInssProLabore } from "../inss";
import { findRule } from "../rules";
import { netToGrossCalculator, payrollCalculator, type PayrollRegime } from "../salary";
import type { PayrollInput } from "../salary";

function payroll(baseSalary: number, referenceDate: string, regime: PayrollRegime = "clt") {
  const input: PayrollInput = {
    baseSalary,
    dependents: 0,
    familyDependents: 0,
    regime,
    earnings: [],
    discounts: [],
    referenceDate,
  };
  const result = payrollCalculator.calculate(input, referenceDate);
  if (!result.ok) throw new Error(result.message);
  const value = (key: string) => result.values.find((each) => each.key === key)?.value;
  return { result, value };
}

describe("Vigências por competência (ano + mês)", () => {
  it("seleciona a tabela de INSS de cada ano", () => {
    expect(findRule("inss", "2024-06-01")?.id).toBe("inss-empregado-2024");
    expect(findRule("inss", "2025-06-01")?.id).toBe("inss-empregado-2025");
    expect(findRule("inss", "2026-06-01")?.id).toBe("inss-empregado-2026");
  });

  it("troca a tabela de IRRF dentro do próprio ano", () => {
    expect(findRule("irrf", "2024-01-15")?.id).toBe("irrf-mensal-2024-01");
    expect(findRule("irrf", "2024-02-01")?.id).toBe("irrf-mensal-2024-02");
    expect(findRule("irrf", "2025-04-30")?.id).toBe("irrf-mensal-2025-01");
    expect(findRule("irrf", "2025-05-01")?.id).toBe("irrf-mensal-2025-05");
    expect(findRule("irrf", "2026-01-01")?.id).toBe("irrf-mensal-2026");
  });

  it("respeita os tetos previdenciários históricos", () => {
    expect(computeInss(20000, "2024-03-01")?.base).toBe(7786.02);
    expect(computeInss(20000, "2025-03-01")?.base).toBe(8157.41);
    expect(computeInss(20000, "2026-03-01")?.base).toBe(8475.55);
  });
});

describe("CLT — competências históricas", () => {
  it("janeiro/2024 difere de fevereiro/2024 em faixa afetada pelo IRRF", () => {
    const jan = payroll(3500, "2024-01-01");
    const feb = payroll(3500, "2024-02-01");
    expect(jan.value("irrf")).not.toBe(feb.value("irrf"));
    // A tabela de fevereiro é mais favorável (faixa de isenção maior).
    expect(feb.value("irrf")!).toBeLessThan(jan.value("irrf")!);
  });

  it("abril/2025 difere de maio/2025 em faixa afetada pelo IRRF", () => {
    const apr = payroll(3500, "2025-04-01");
    const may = payroll(3500, "2025-05-01");
    expect(may.value("irrf")!).toBeLessThan(apr.value("irrf")!);
  });

  it("não aplica a redução de IR de 2026 em 2024 e 2025", () => {
    for (const date of ["2024-02-01", "2025-05-01"]) {
      const { result } = payroll(4000, date);
      const irrfStep = result.steps.find((step) => step.label === "IRRF");
      const reduction = irrfStep?.children?.find((child) =>
        child.label.startsWith("Redução mensal"),
      );
      expect(reduction?.value ?? 0).toBe(0);
    }
    // Em 2026 a redução existe e zera o imposto nesse patamar.
    expect(payroll(4000, "2026-01-01").value("irrf")).toBe(0);
  });

  it("bruto de R$ 3.000 muda de líquido conforme o ano", () => {
    const y2024 = payroll(3000, "2024-02-01");
    const y2025 = payroll(3000, "2025-05-01");
    const y2026 = payroll(3000, "2026-01-01");

    // INSS progressivo: faixas maiores => desconto menor.
    expect(y2024.value("inss")!).toBeGreaterThan(y2025.value("inss")!);
    expect(y2025.value("inss")!).toBeGreaterThan(y2026.value("inss")!);
    expect(y2026.value("net")!).toBeGreaterThan(y2025.value("net")!);
    expect(y2025.value("net")!).toBeGreaterThan(y2024.value("net")!);
  });
});

describe("Pró-labore — INSS de contribuinte individual", () => {
  it("aplica 11% sobre a base", () => {
    expect(computeInssProLabore(5000, "2026-01-01")?.total).toBe(550);
    expect(computeInssProLabore(3000, "2025-06-01")?.total).toBe(330);
    expect(computeInssProLabore(1518, "2025-06-01")?.total).toBe(166.98);
  });

  it("limita a base ao teto da competência", () => {
    for (const [date, teto] of [
      ["2024-06-01", 7786.02],
      ["2025-06-01", 8157.41],
      ["2026-06-01", 8475.55],
    ] as const) {
      const high = computeInssProLabore(30000, date)!;
      expect(high.base).toBe(teto);
      expect(high.total).toBeCloseTo(Math.round(teto * 11) / 100, 2);
      // Nunca ultrapassa 11% do teto.
      expect(high.total).toBeLessThanOrEqual((teto * 11) / 100 + 0.01);
    }

    const above = payroll(8000, "2026-01-01", "pro-labore");
    expect(above.value("inss")).toBe(880);
  });

  it("respeita o limite mínimo do salário de contribuição", () => {
    const low = computeInssProLabore(1000, "2025-06-01")!;
    expect(low.floorApplied).toBe(true);
    expect(low.base).toBe(1518);
  });

  it("não gera FGTS nem salário-família", () => {
    const input: PayrollInput = {
      baseSalary: 5000,
      dependents: 0,
      familyDependents: 2,
      regime: "pro-labore",
      earnings: [],
      discounts: [],
      referenceDate: "2026-01-01",
    };
    const result = payrollCalculator.calculate(input, "2026-01-01");
    if (!result.ok) throw new Error(result.message);
    expect(result.values.some((value) => value.key.startsWith("fgts"))).toBe(false);
    expect(result.values.some((value) => value.key === "salario-familia")).toBe(false);
    expect(result.steps.some((step) => step.label === "FGTS")).toBe(false);
    expect(result.steps.some((step) => step.label === "Salário-família")).toBe(false);
  });

  it("continua sujeito ao IRRF da competência", () => {
    const pro = payroll(5000, "2025-05-01", "pro-labore");
    expect(pro.value("irrf")!).toBeGreaterThan(0);
    // INSS de 11% é maior que o progressivo de empregado no mesmo valor.
    const clt = payroll(5000, "2025-05-01");
    expect(pro.value("inss")!).toBeGreaterThan(clt.value("inss")!);
  });

  it("faz o caminho inverso do pró-labore com diferença máxima de R$ 0,01", () => {
    const forward = payroll(5000, "2026-01-01", "pro-labore");
    const net = forward.value("net")!;

    const reverse = netToGrossCalculator.calculate(
      {
        netSalary: net,
        dependents: 0,
        regime: "pro-labore",
        earnings: [],
        discounts: [],
        referenceDate: "2026-01-01",
      },
      "2026-01-01",
    );
    if (!reverse.ok) throw new Error(reverse.message);
    const base = reverse.values.find((value) => value.key === "base-salary")!.value;
    expect(Math.abs(base - 5000)).toBeLessThanOrEqual(0.0101);
  });
});
