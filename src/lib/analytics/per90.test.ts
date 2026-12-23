import { describe, expect, it } from "vitest";
import { per90 } from "@/lib/analytics/per90";

describe("per90", () => {
  it("returns the total unchanged for exactly 90 minutes", () => {
    expect(per90(2, 90)).toBe(2);
  });

  it("scales up for players with fewer minutes", () => {
    // 1 goal in 45 minutes = a rate of 2 goals per 90
    expect(per90(1, 45)).toBe(2);
  });

  it("scales down over many matches", () => {
    // 3 goals in 900 minutes (10 full matches) = 0.3 per 90
    expect(per90(3, 900)).toBeCloseTo(0.3);
  });

  it("returns null when the player has not played", () => {
    expect(per90(0, 0)).toBeNull();
  });

  it("Robert Lewangoalski", () => {
    expect(per90(5, 9)).toBe(50);
  });
});
