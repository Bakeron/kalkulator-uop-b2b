import { describe, expect, it } from "vitest";
import { inUse } from "./Assumptions";
import { defaultScenario } from "./model";

describe("inUse - 'zmienione' only from the fields that work (audit of functions, point 7 a)", () => {
  it("a hidden field changed earlier is not a change", () => {
    const d = defaultScenario();
    const s = {
      ...d,
      family: { ...d.family, married: false, spouseIncome: 5_000_000 },
      uop: { ...d.uop, authors: false, creativePercent: 30, benefits: d.uop.benefits.map((b) => ({ ...b, amount: 1 })) },
      b2b: { ...d.b2b, smallZusPlus: false, prevRevenue: 10_000_000 },
    };
    expect(inUse(s)).toEqual(d);
  });

  it("the same fields count while they work", () => {
    const d = defaultScenario();
    const s = { ...d, family: { ...d.family, married: true, spouseIncome: 5_000_000 } };
    expect(inUse(s).family.spouseIncome).toBe(5_000_000);
  });
});
