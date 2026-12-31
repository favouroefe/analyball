import { describe, expect, it } from "vitest";
import { per90OrNull, playerRates, ratio } from "./playerRates.ts";

describe("per90OrNull", () => {
  it("scales a total to 90 minutes", () => {
    expect(per90OrNull(5, 776)).toBeCloseTo(0.58, 2);
  });
  it("is null when the total is unknown or nothing was played", () => {
    expect(per90OrNull(null, 900)).toBeNull();
    expect(per90OrNull(3, 0)).toBeNull();
  });
});

describe("ratio", () => {
  it("divides part by whole", () => {
    expect(ratio(32, 40)).toBeCloseTo(0.8);
  });
  it("is null when either side is unknown or the whole is 0", () => {
    expect(ratio(null, 40)).toBeNull();
    expect(ratio(3, null)).toBeNull();
    expect(ratio(0, 0)).toBeNull();
  });
});

describe("playerRates", () => {
  it("computes every rate, keeping unknowns as null", () => {
    const rates = playerRates({
      minutes: 900,
      stats: {
        goals: 5,
        assists: null,
        shots: 20,
        shotsOnTarget: 10,
        passes: 400,
        passesCompleted: 340,
        keyPasses: 9,
        tackles: 0,
        interceptions: null,
        duels: 0,
        duelsWon: 0,
        dribbles: 4,
        dribblesWon: 3,
      },
    });
    expect(rates.goalsPer90).toBeCloseTo(0.5);
    expect(rates.assistsPer90).toBeNull();
    expect(rates.tacklesPer90).toBe(0);
    expect(rates.shotAccuracy).toBeCloseTo(0.5);
    expect(rates.passAccuracy).toBeCloseTo(0.85);
    expect(rates.duelWinRate).toBeNull(); // 0 duels: no rate, not 0%
    expect(rates.dribbleSuccess).toBeCloseTo(0.75);
  });
});
