import { describe, expect, it } from "vitest";

import { computeHourlyAmount, parseHoursInput } from "../rubricas/hourly";
import { payrollCalculator } from "../salary";

describe("Proventos por hora", () => {
  it("interpreta HH:MM", () => {
    expect(parseHoursInput("23:25")).toBeCloseTo(23 + 25 / 60, 6);
    expect(parseHoursInput("abc")).toBeNull();
  });

  it("hora extra 50%: 23:25 com salário 2.200 / 220h", () => {
    // hora = 10,00; 23h25 × 15,00 = 351,25
    expect(computeHourlyAmount("hora-extra-50", "23:25", 2200, 220)).toBe(351.25);
    expect(computeHourlyAmount("hora-extra-100", "10:00", 2200, 220)).toBe(200);
    expect(computeHourlyAmount("adicional-noturno", "10:00", 2200, 220)).toBe(20);
  });

  it("entra na folha com incidências", () => {
    const r = payrollCalculator.calculate({
      baseSalary: 2200,
      dependents: 0,
      monthlyHours: 220,
      earnings: [
        { id: "h", description: "Hora extra 50%", amount: 0, inss: true, irrf: true, fgts: true, rubricId: "hora-extra-50", hours: "23:25" },
      ],
      discounts: [],
      referenceDate: "2026-01-01",
    });
    if (!r.ok) throw new Error(r.message);
    expect(r.values.find((v) => v.key === "gross")!.value).toBe(2551.25);
  });
});
