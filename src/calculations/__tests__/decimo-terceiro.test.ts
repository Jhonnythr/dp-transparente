import { describe, expect, it } from "vitest";

import { computeInss } from "../inss";
import { computeIrrf } from "../irrf";
import { avosFromAdmission, thirteenthCalculator, type ThirteenthInput } from "../thirteenth";

function calc(input: Partial<ThirteenthInput>, reference = "2026-12-01") {
  const result = thirteenthCalculator.calculate(
    { grossSalary: 3000, months: 12, dependents: 0, ...input, referenceDate: reference },
    reference,
  );
  if (!result.ok) throw new Error(result.message);
  return result;
}
const val = (r: ReturnType<typeof calc>, key: string) => r.values.find((v) => v.key === key)!.value;

describe("13º salário", () => {
  it("1: integral", () => {
    const r = calc({});
    expect(val(r, "total.bruto")).toBe(3000);
    expect(val(r, "first.adiantamento")).toBe(1500);
    expect(val(r, "first.descontos")).toBe(0);
    expect(val(r, "second.total") - val(r, "second.primeira")).toBe(1500);
  });

  it("2: proporcional 6 avos", () => {
    const r = calc({ months: 6 });
    expect(val(r, "total.bruto")).toBe(1500);
    expect(val(r, "first.adiantamento")).toBe(750);
  });

  it("3: com média", () => {
    const r = calc({ averages: 500 });
    expect(val(r, "total.base")).toBe(3500);
    expect(val(r, "total.bruto")).toBe(3500);
    expect(val(r, "first.adiantamento")).toBe(1750);
  });

  it("4: INSS separado, na parcela final, com teto", () => {
    const r = calc({});
    expect(val(r, "second.inss")).toBe(computeInss(3000, "2026-12-01")!.total);
    const high = calc({ grossSalary: 20000 });
    const teto = computeInss(1_000_000, "2026-12-01")!.total;
    expect(val(high, "second.inss")).toBe(teto);
  });

  it("5: IRRF sem desconto simplificado + dedução do INSS", () => {
    const r = calc({ grossSalary: 8000 });
    const inss = val(r, "second.inss");
    expect(val(r, "irrf.base")).toBe(Number((8000 - inss).toFixed(2)));
    expect(val(r, "second.irrf")).toBeGreaterThan(0);
    const expected = computeIrrf(
      { taxableEarnings: 8000, inss, dependents: 0, allowSimplified: false },
      "2026-12-01",
    )!.tax;
    expect(val(r, "second.irrf")).toBe(expected);
    const net = val(r, "total.bruto") - inss - val(r, "second.irrf");
    expect(val(r, "net.total")).toBeCloseTo(net, 2);
  });

  it("6: FGTS por parcela não reduz líquido", () => {
    const r = calc({});
    expect(val(r, "fgts.primeira")).toBe(120);
    expect(val(r, "fgts.segunda")).toBe(120);
    expect(val(r, "fgts.total")).toBe(240);
    expect(val(r, "net.total")).toBe(3000 - val(r, "second.inss") - val(r, "second.irrf"));
  });

  it("7: dependente reduz a base de IRRF", () => {
    const zero = calc({ grossSalary: 8000 }, "2025-12-01");
    const one = calc({ grossSalary: 8000, dependents: 1 }, "2025-12-01");
    expect(Number((val(zero, "irrf.base") - val(one, "irrf.base")).toFixed(2))).toBe(189.59);
  });

  it("8: histórico 2024/2025/2026 usa tabelas próprias", () => {
    for (const ref of ["2024-12-01", "2025-12-01", "2026-12-01"]) {
      const r = calc({ grossSalary: 5000 }, ref);
      expect(val(r, "second.inss")).toBe(computeInss(5000, ref)!.total);
      expect(r.appliedRules.some((rule) => rule.effectiveFrom <= ref)).toBe(true);
    }
    expect(calc({ grossSalary: 5000 }, "2024-12-01").appliedRules[0]!.ruleId).not.toBe(
      calc({ grossSalary: 5000 }, "2026-12-01").appliedRules[0]!.ruleId,
    );
  });

  it("9: avos pela admissão", () => {
    expect(avosFromAdmission("2026-07-10", 2026)).toBe(6);
    expect(avosFromAdmission("2026-07-20", 2026)).toBe(5);
    expect(avosFromAdmission("2025-03-01", 2026)).toBe(12);
    expect(avosFromAdmission("2026-01-01", 2026)).toBe(12);
  });

  it("outros descontos e adiantamento integral", () => {
    const r = calc({
      discounts: [{ id: "p", description: "Pensão", amount: 300, irrfDeductible: true }],
    });
    expect(val(r, "second.outros")).toBe(300);
    const full = calc({ paymentMode: "full-advance" });
    expect(val(full, "first.adiantamento")).toBe(3000);
    expect(val(full, "net.total")).toBe(3000 - val(full, "second.inss") - val(full, "second.irrf"));
  });
});
