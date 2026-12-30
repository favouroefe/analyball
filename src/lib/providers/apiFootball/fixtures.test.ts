import { describe, expect, it } from "vitest";
import { mapFixtures, readMatchweek } from "./fixtures.ts";

// FICTIONAL data in API-Football's shape.
function fixture(overrides: { id?: number; status?: string; home?: number; away?: number; goals?: [number | null, number | null]; round?: string; league?: number; season?: number } = {}) {
  const [homeGoals, awayGoals] = overrides.goals ?? [2, 1];
  return {
    fixture: { id: overrides.id ?? 9001, date: "2024-08-17T14:00:00+00:00", status: { short: overrides.status ?? "FT" } },
    league: { id: overrides.league ?? 39, season: overrides.season ?? 2024, round: overrides.round ?? "Regular Season - 3" },
    teams: { home: { id: overrides.home ?? 101 }, away: { id: overrides.away ?? 102 } },
    goals: { home: homeGoals, away: awayGoals },
  };
}

describe("mapFixtures", () => {
  it("maps a finished match", () => {
    const { matches, skipped, warnings } = mapFixtures([fixture()], 39, 2024);
    expect(skipped).toBe(0);
    expect(warnings).toEqual([]);
    expect(matches).toEqual([
      {
        id: "9001",
        matchweek: 3,
        kickoff: "2024-08-17T14:00:00.000Z",
        status: "finished",
        homeTeamId: "101",
        awayTeamId: "102",
        homeGoals: 2,
        awayGoals: 1,
      },
    ]);
  });

  it("collapses provider status codes into our statuses", () => {
    const codes = ["NS", "2H", "AET", "PEN", "PST", "ABD"];
    const data = codes.map((status, i) => fixture({ id: 9100 + i, status, goals: status === "NS" || status === "PST" ? [null, null] : [1, 1] }));
    expect(mapFixtures(data, 39, 2024).matches.map((m) => m.status)).toEqual([
      "scheduled",
      "live",
      "finished",
      "finished",
      "postponed",
      "cancelled",
    ]);
  });

  it("keeps a scheduled match's missing score as null", () => {
    const [match] = mapFixtures([fixture({ status: "NS", goals: [null, null] })], 39, 2024).matches;
    expect(match.homeGoals).toBeNull();
    expect(match.awayGoals).toBeNull();
  });

  it("skips, with a warning, statuses we don't store, finished matches without a score, and nonsense teams", () => {
    const { matches, skipped, warnings } = mapFixtures(
      [
        fixture({ id: 1, status: "AWD" }),
        fixture({ id: 2, status: "FT", goals: [1, null] }),
        fixture({ id: 3, home: 101, away: 101 }),
      ],
      39,
      2024,
    );
    expect(matches).toEqual([]);
    expect(skipped).toBe(3);
    expect(warnings).toHaveLength(3);
    expect(warnings[0]).toContain("Match 1");
  });

  it("skips a match listed twice", () => {
    const { matches, skipped } = mapFixtures([fixture(), fixture()], 39, 2024);
    expect(matches).toHaveLength(1);
    expect(skipped).toBe(1);
  });

  it("ignores other leagues and seasons without counting them as skipped", () => {
    const { matches, skipped } = mapFixtures([fixture({ league: 140 }), fixture({ season: 2023 })], 39, 2024);
    expect(matches).toEqual([]);
    expect(skipped).toBe(0);
  });

  it("rejects malformed data instead of storing it", () => {
    expect(() => mapFixtures({}, 39, 2024)).toThrow(/Fixtures: response should be an array/);
    expect(() => mapFixtures([fixture({ goals: [-1, 0] })], 39, 2024)).toThrow(/goals.home/);
    const badDate = fixture();
    badDate.fixture.date = "not a date";
    expect(() => mapFixtures([badDate], 39, 2024)).toThrow(/fixture.date/);
  });
});

describe("readMatchweek", () => {
  it("reads numbered league rounds only", () => {
    expect(readMatchweek("Regular Season - 38")).toBe(38);
    expect(readMatchweek("Relegation Round")).toBeNull();
    expect(readMatchweek(null)).toBeNull();
  });
});
