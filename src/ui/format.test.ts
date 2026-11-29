import { describe, expect, it } from "vitest";
import { parseZl } from "./format";

describe("parseZl", () => {
  it("reads amounts the way people type them", () => {
    expect(parseZl("12 000")).toBe(1_200_000);
    expect(parseZl("12000,50")).toBe(1_200_050);
    expect(parseZl("12 000 zł")).toBe(1_200_000);
    expect(parseZl("12000.5")).toBe(1_200_050);
  });
  it("takes a dot before 3 digits as the thousands separator (audit 29.11.2026: 15.000 gave 15 zł)", () => {
    expect(parseZl("15.000")).toBe(1_500_000);
    expect(parseZl("1.250.000,50")).toBe(125_000_050);
    expect(parseZl("15.00")).toBe(1_500);
  });
  it("rejects what is not an amount", () => {
    for (const t of ["", "   ", "abc", "-5000", "1e5", "15.0000", "12,000,00"]) expect(parseZl(t)).toBeNull();
  });
});
