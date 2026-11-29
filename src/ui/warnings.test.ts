import { describe, expect, it } from "vitest";
import rates2026 from "../rates/2026.json";
import { loadRates, type RatesFile } from "../calc/rates";
import { defaultScenario, mainResult, type Scenario } from "./model";
import { warningsOf } from "./warnings";

const rates = loadRates(rates2026 as RatesFile);
const of = (change: (s: Scenario) => Scenario) => {
  const s = change(defaultScenario());
  return warningsOf(mainResult(s, rates), s, rates);
};

describe("warningsOf", () => {
  it("Mały ZUS Plus refused after a year over the limit - first, in the B2B group, with its act", () => {
    const list = of((s) => ({ ...s, b2b: { ...s.b2b, smallZusPlus: true, prevRevenue: 50_000_000 } }));
    expect(list[0]).toMatchObject({ key: "maly-zus-plus-niedostepny", group: "b2b" });
    expect(list[0]!.text).toMatch(/nie przysługuje/);
    expect(list[0]!.hint.more?.url).toMatch(/^https:\/\//);
  });

  it("every warning once, the advice last", () => {
    const list = of((s) => ({ ...s, vat: "zwolniony", b2bRate: 5_000_000, b2b: { ...s.b2b, formerEmployer: true } }));
    const keys = list.map((w) => w.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("limit-zwolnienia-vat");
    expect(keys.indexOf("byly-pracodawca")).toBeLessThan(keys.indexOf("jeden-klient"));
    expect(list.find((w) => w.key === "limit-zwolnienia-vat")!.group).toBe("vat");
  });

  it("joint return with a business off the scale and many clients - the family group, no client note", () => {
    const list = of((s) => ({ ...s, form: "liniowy", family: { ...s.family, married: true, joint: true, spouseIncome: 0 }, b2b: { ...s.b2b, clients: "kilku" } }));
    expect(list.map((w) => [w.key, w.group])).toContainEqual(["wspolne-niedostepne", "family"]);
    expect(list.some((w) => w.key === "jeden-klient")).toBe(false);
  });

  it("IP Box better only while it is not the form shown", () => {
    const auto = of((s) => s);
    const ipbox = of((s) => ({ ...s, form: "ipbox" }));
    expect(auto.some((w) => w.key === "ip-box-lepszy")).toBe(true);
    expect(ipbox.some((w) => w.key === "ip-box-lepszy")).toBe(false);
    expect(ipbox.some((w) => w.key === "ip-box-ewidencja")).toBe(true);
  });
});
