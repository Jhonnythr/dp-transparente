import { describe, expect, it } from "vitest";

import {
  proportionalNoticeDays,
  terminationCalculator,
  terminationInfo,
  type TerminationInput,
} from "../termination";
import type { CalculationResult } from "../types";

const base: TerminationInput = {
  grossSalary: 3000,
  admissionDate: "2023-01-02",
  terminationDate: "2026-06-15",
  reason: "sem-justa-causa",
  noticeMode: "indenizado",
  dependents: 0,
  fgtsBalance: 20000,
};

const run = (patch: Partial<TerminationInput> = {}) =>
  terminationCalculator.calculate({ ...base, ...patch }, (patch.terminationDate ?? base.terminationDate));
const v = (r: CalculationResult, key: string) => {
  if (!r.ok) throw new Error(r.message);
  return r.values.find((x) => x.key === key)?.value ?? 0;
};

describe("rescisão", () => {
  it("1. sem justa causa: saldo 15 dias, aviso indenizado, multa 40%", () => {
    const r = run();
    expect(v(r, "verbas.saldo")).toBe(1500);
    expect(v(r, "verbas.aviso")).toBeGreaterThan(3000);
    expect(v(r, "fgts.multa")).toBe(8000);
    expect(terminationInfo(r)!.withdrawal).toBe("SIM");
  });
  it("2. pedido de demissão: sem aviso indenizado e sem multa", () => {
    const r = run({ reason: "pedido-demissao", employeeNotice: "cumprido" });
    expect(v(r, "verbas.aviso")).toBe(0);
    expect(v(r, "fgts.multa")).toBe(0);
    expect(v(r, "verbas.decimo")).toBeGreaterThan(0);
  });
  it("3. justa causa: só saldo e férias vencidas", () => {
    const r = run({ reason: "justa-causa", vestedVacationPeriods: 1 });
    expect(v(r, "verbas.decimo")).toBe(0);
    expect(v(r, "verbas.ferias-proporcionais")).toBe(0);
    expect(v(r, "verbas.ferias-vencidas")).toBe(3000);
    expect(v(r, "verbas.terco-vencidas")).toBe(1000);
    expect(v(r, "fgts.multa")).toBe(0);
  });
  it("4. acordo: multa 20% e saque até 80%", () => {
    const r = run({ reason: "acordo" });
    expect(v(r, "fgts.multa")).toBe(4000);
    expect(terminationInfo(r)!.withdrawal).toBe("ATÉ 80% DO SALDO");
  });
  it("5. rescisão indireta equivale à dispensa sem justa causa", () => {
    expect(v(run({ reason: "rescisao-indireta" }), "fgts.multa")).toBe(8000);
  });
  it("6. contrato a prazo: término normal sem aviso e sem multa", () => {
    const r = run({ contractType: "experiencia", reason: "termino-prazo", admissionDate: "2026-04-01", terminationDate: "2026-06-29", contractEndDate: "2026-06-29" });
    expect(v(r, "verbas.aviso")).toBe(0);
    expect(v(r, "fgts.multa")).toBe(0);
  });
  it("7. antecipada pelo empregador: art. 479 = metade até o termo", () => {
    const r = run({ contractType: "experiencia", reason: "antecipada-empregador", admissionDate: "2026-04-01", terminationDate: "2026-05-30", contractEndDate: "2026-06-29" });
    expect(v(r, "verbas.art479")).toBe(1500);
  });
  it("8. antecipada pelo empregado: art. 480 apenas se informado", () => {
    const r = run({ contractType: "experiencia", reason: "antecipada-empregado", admissionDate: "2026-04-01", terminationDate: "2026-05-30", contractEndDate: "2026-06-29", employeeIndemnity: 200 });
    expect(v(r, "descontos.art480")).toBe(200);
  });
  it("9. aviso proporcional", () => {
    expect(proportionalNoticeDays(1)).toBe(33);
    expect(proportionalNoticeDays(5)).toBe(45);
    expect(proportionalNoticeDays(10)).toBe(60);
    expect(proportionalNoticeDays(20)).toBe(90);
  });
  it("10. aviso indenizado = remuneração ÷ 30 × dias", () => {
    expect(v(run(), "verbas.aviso")).toBe(3900); // 3 anos → 39 dias × 100
  });
  it("11. FGTS e multa ficam fora do líquido", () => {
    const r = run();
    expect(v(r, "net")).toBeCloseTo(v(r, "verbas.total") - v(r, "descontos.total"), 2);
  });
  it("12. INSS/IRRF não incidem sobre verbas indenizatórias", () => {
    const a = run({ vestedVacationPeriods: 0 });
    const b = run({ vestedVacationPeriods: 1 });
    expect(v(b, "descontos.inss")).toBe(v(a, "descontos.inss"));
    expect(v(b, "descontos.irrf")).toBe(v(a, "descontos.irrf"));
  });
  it("13. histórico 2024/2025/2026 calcula", () => {
    for (const d of ["2024-06-15", "2025-06-15", "2026-06-15"]) {
      expect(run({ terminationDate: d, admissionDate: "2022-01-03" }).ok).toBe(true);
    }
  });
  it("14. culpa recíproca: multa 20%", () => {
    expect(v(run({ reason: "culpa-reciproca" }), "fgts.multa")).toBe(4000);
  });
});
