import { describe, expect, it } from "vitest";
import { ageOn, formatDate, formatNumber, formatPercent } from "./format.ts";

describe("format", () => {
  it("shows unknown values as an en dash, never 0", () => {
    expect(formatNumber(null)).toBe("–");
    expect(formatPercent(null)).toBe("–");
    expect(formatNumber(0.583, 2)).toBe("0.58");
    expect(formatPercent(0.854)).toBe("85%");
  });

  it("formats dates in UTC", () => {
    expect(formatDate("2024-08-17T23:30:00+00:00")).toBe("17 Aug 2024");
  });

  it("counts age in whole years, before and after the birthday", () => {
    expect(ageOn("2000-08-20", "2024-08-01T00:00:00Z")).toBe(23);
    expect(ageOn("2000-08-01", "2024-08-01T00:00:00Z")).toBe(24);
    expect(ageOn(null, "2024-08-01T00:00:00Z")).toBeNull();
  });
});
