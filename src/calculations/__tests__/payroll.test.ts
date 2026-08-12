import { describe, expect, it } from "vitest";

import { computeFgts } from "../fgts";
import { computeInss } from "../inss";
import { computeIrrf } from "../irrf";
import { payrollCalculator, type PayrollInput } from "../salary";

const REF = "2026-01-01";
const inss = (base: number) => computeInss(base, REF)!.total;

describe("INSS 2026 (progressivo)", () => {
  it("primeira faixa", () => {
    expect(inss(1500)).toBeCloseTo(112.5, 2);
  });
  it("limite exato da primeira faixa", () => {
    expect(inss(1621)).toBeCloseTo(121.58, 2);
  });
  it("segunda faixa", () => {
    expect(inss(2500)).toBeCloseTo(200.69, 2);
  });
  it("limite exato da segunda faixa", () => {
    expect(inss(2902.84)).toBeCloseTo(236.95, 2);
  });
  it("terceira faixa", () => {
    expect(inss(4000)).toBeCloseTo(368.61, 2);
  });
  it("limite exato da terceira faixa", () => {
    expect(inss(4354.27)).toBeCloseTo(411.12, 2);
  });
  it("quarta faixa", () => {
    expect(inss(6000)).toBeCloseTo(641.52, 2);
  });
  it("limita a base ao teto", () => {
    const acima = computeInss(20000, REF)!;
    expect(acima.cappedByCeiling).toBe(true);
    expect(acima.base).toBeCloseTo(8475.55, 2);
    expect(acima.total).toBeCloseTo(inss(8475.55), 2);
  });
});

describe("IRRF 2026", () => {
  it("isento abaixo da primeira faixa", () => {
    const r = computeIrrf({ taxableEarnings: 2000, inss: 150, dependents: 0 }, REF)!;
    expect(r.tax).toBe(0);
  });

  it("exemplo oficial: salário 4.000 com INSS 373,41 resulta em IRRF zero", () => {
    const r = computeIrrf({ taxableEarnings: 4000, inss: 373.41, dependents: 0 }, REF)!;
    expect(r.method).toBe("simplified");
    expect(r.base).toBeCloseTo(3392.8, 2);
    expect(r.taxBeforeReduction).toBeCloseTo(114.76, 2);
    expect(r.tax).toBeCloseTo(0, 2);
  });

  it("exemplo oficial: salário 6.000 com INSS 649,60 resulta em IRRF 382,88", () => {
    const r = computeIrrf({ taxableEarnings: 6000, inss: 649.6, dependents: 0 }, REF)!;
    expect(r.method).toBe("legal");
    expect(r.base).toBeCloseTo(5350.4, 2);
    expect(r.taxBeforeReduction).toBeCloseTo(562.63, 2);
    expect(r.reduction).toBeCloseTo(179.75, 2);
    expect(r.tax).toBeCloseTo(382.88, 2);
  });

  it("não aplica redução a partir de 7.350", () => {
    const r = computeIrrf({ taxableEarnings: 8000, inss: inss(8000), dependents: 0 }, REF)!;
    expect(r.reduction).toBe(0);
    expect(r.tax).toBeGreaterThan(0);
  });

  it("deduz dependentes", () => {
    const sem = computeIrrf({ taxableEarnings: 9000, inss: inss(9000), dependents: 0 }, REF)!;
    const com = computeIrrf({ taxableEarnings: 9000, inss: inss(9000), dependents: 2 }, REF)!;
    expect(sem.base - com.base).toBeCloseTo(379.18, 2);
  });
});

describe("FGTS", () => {
  it("8% da base", () => {
    expect(computeFgts(3000, REF)!.amount).toBeCloseTo(240, 2);
  });
  it("ignora rubricas sem incidência de FGTS", () => {
    const input: PayrollInput = {
      baseSalary: 3000,
      dependents: 0,
      earnings: [
        { id: "a", description: "Triênio", amount: 500, inss: true, irrf: true, fgts: true },
        { id: "b", description: "Ajuda de custo", amount: 300, inss: false, irrf: false, fgts: false },
      ],
      discounts: [],
      referenceDate: REF,
    };
    const result = payrollCalculator.calculate(input);
    if (!result.ok) throw new Error(result.message);
    const value = (key: string) => result.values.find((v) => v.key === key)!.value;
    expect(value("fgts-base")).toBeCloseTo(3500, 2);
    expect(value("fgts")).toBeCloseTo(280, 2);
    expect(value("gross")).toBeCloseTo(3800, 2);
    expect(value("inss-base")).toBeCloseTo(3500, 2);
  });
});

describe("Folha completa", () => {
  it("calcula bruto, descontos e líquido sem descontar FGTS", () => {
    const input: PayrollInput = {
      baseSalary: 6000,
      dependents: 1,
      earnings: [],
      discounts: [
        { id: "d1", description: "Plano de saúde", amount: 200, irrfDeductible: false },
        { id: "d2", description: "Pensão alimentícia", amount: 300, irrfDeductible: true },
      ],
      referenceDate: REF,
    };
    const result = payrollCalculator.calculate(input);
    if (!result.ok) throw new Error(result.message);
    const value = (key: string) => result.values.find((v) => v.key === key)!.value;

    const expectedInss = inss(6000);
    const expectedIrrf = computeIrrf(
      { taxableEarnings: 6000, inss: expectedInss, dependents: 1, otherLegalDeductions: 300 },
      REF,
    )!.tax;

    expect(value("gross")).toBeCloseTo(6000, 2);
    expect(value("inss")).toBeCloseTo(expectedInss, 2);
    expect(value("irrf")).toBeCloseTo(expectedIrrf, 2);
    expect(value("total-discounts")).toBeCloseTo(expectedInss + expectedIrrf + 500, 2);
    expect(value("net")).toBeCloseTo(6000 - (expectedInss + expectedIrrf + 500), 2);
    expect(value("fgts")).toBeCloseTo(480, 2);
  });

  it("rejeita salário base zerado", () => {
    const result = payrollCalculator.calculate({
      baseSalary: 0,
      dependents: 0,
      earnings: [],
      discounts: [],
      referenceDate: REF,
    });
    expect(result.ok).toBe(false);
  });
});
