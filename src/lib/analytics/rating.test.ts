import { describe, expect, it } from "vitest";
import { impactScores, type Appearance, type TeamMatch } from "./impact.ts";
import { percentileRank, rateByPosition, shrinkTowardsAverage, type RatingInput, type RatingStats } from "./rating.ts";

// FICTIONAL players.
const blank: RatingStats = {
  goals: 0, assists: 0, shots: 0, shotsOnTarget: 0, passes: 0, passesCompleted: 0, keyPasses: 0, tackles: 0,
  interceptions: 0, blocks: 0, duels: 0, duelsWon: 0, dribbles: 0, dribblesWon: 0, saves: null, goalsConceded: null,
};
const player = (playerId: string, stats: Partial<RatingStats>, minutes = 900, position: RatingInput["position"] = "Attacker"): RatingInput => ({
  playerId,
  position,
  minutes,
  stats: { ...blank, ...stats },
});

describe("percentileRank", () => {
  it("counts peers below, with ties as half", () => {
    expect(percentileRank(3, [1, 2, 3, 4])).toBe(62.5); // 2 below + half of 1 tie, of 4
    expect(percentileRank(5, [5])).toBe(50);
    expect(percentileRank(9, [1, 2, 9])).toBeCloseTo(83.33, 1);
  });
});

describe("shrinkTowardsAverage", () => {
  it("pulls small samples towards 50 and barely moves big ones", () => {
    expect(shrinkTowardsAverage(90, 450)).toBeCloseTo(63.33, 1); // (450×90 + 900×50) / 1350
    expect(shrinkTowardsAverage(90, 3420)).toBeCloseTo(81.67, 1);
    expect(shrinkTowardsAverage(50, 100)).toBe(50);
  });
});

describe("rateByPosition", () => {
  it("ranks a better forward above a worse one, and explains why", () => {
    const ratings = rateByPosition([
      player("good", { goals: 10, shots: 40, shotsOnTarget: 20, assists: 5, keyPasses: 20 }),
      player("poor", { goals: 1, shots: 10, shotsOnTarget: 2, assists: 0, keyPasses: 2 }),
    ]);
    const good = ratings.get("good")!;
    const poor = ratings.get("poor")!;
    expect(good.rating).toBeGreaterThan(poor.rating);
    expect(good.categories.find((c) => c.key === "scoring")?.metrics.map((m) => m.key)).toContain("goalsPer90");
  });

  it("compares players only with their own position, and skips small samples", () => {
    const ratings = rateByPosition([
      player("fw", { goals: 1 }),
      player("df", { goals: 1 }, 900, "Defender"),
      player("sub", { goals: 5 }, 200),
    ]);
    expect(ratings.get("fw")?.position).toBe("Attacker");
    expect(ratings.get("df")?.position).toBe("Defender");
    expect(ratings.has("sub")).toBe(false);
  });

  it("leaves out shares with too few attempts instead of treating them as perfect", () => {
    const [rating] = rateByPosition([player("a", { dribbles: 1, dribblesWon: 1 })]).values();
    const creating = rating.categories.find((c) => c.key === "creating");
    expect(creating?.metrics.some((m) => m.key === "dribbleSuccess")).toBe(false);
  });

  it("rates keepers on goalkeeping, where conceding less is better", () => {
    const keeper = (id: string, conceded: number) => player(id, { saves: 30, goalsConceded: conceded }, 900, "Goalkeeper");
    const ratings = rateByPosition([keeper("tight", 5), keeper("leaky", 20)]);
    expect(ratings.get("tight")!.rating).toBeGreaterThan(ratings.get("leaky")!.rating);
  });
});

describe("impactScores", () => {
  // Team T plays 10 matches: wins the 5 that "star" plays fully, loses the 5 he misses.
  const matches: TeamMatch[] = Array.from({ length: 10 }, (_, i) => ({
    matchId: `m${i}`,
    teamId: "T",
    goalsFor: i < 5 ? 2 : 0,
    goalsAgainst: i < 5 ? 0 : 1,
  }));
  const appearances: Appearance[] = [
    ...matches.slice(0, 5).map((m) => ({ playerId: "star", teamId: "T", matchId: m.matchId, minutes: 90 })),
    ...matches.slice(5).map((m) => ({ playerId: "other", teamId: "T", matchId: m.matchId, minutes: 90 })),
  ];

  it("credits the team's results while the player is on the pitch", () => {
    const scores = impactScores(appearances, matches);
    const star = scores.get("star")!;
    expect(star.pointsOn).toBe(3);
    expect(star.pointsOff).toBeLessThan(star.pointsOn);
    expect(star.impact).toBeGreaterThan(scores.get("other")!.impact);
  });

  it("pulls 'off the pitch' towards the team average when there's little of it", () => {
    const everPresent = matches.map((m) => ({ playerId: "ever", teamId: "T", matchId: m.matchId, minutes: 90 }));
    const ever = impactScores(everPresent, matches).get("ever")!;
    expect(ever.pointsOff).toBeCloseTo(1.5); // no off time: exactly the team average (15 points / 10)
    expect(ever.pointsOn).toBeCloseTo(1.5);
  });
});
