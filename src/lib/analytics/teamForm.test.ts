import { describe, expect, it } from "vitest";
import { formTable, rollingPointsPerMatch, summarise, teamResults, type SeasonMatch } from "./teamForm";

// FICTIONAL matches between teams "1", "2" and "3".
function match(id: string, day: number, home: string, away: string, hg: number | null, ag: number | null, status: SeasonMatch["status"] = "finished"): SeasonMatch {
  return { id, matchweek: day, kickoff: `2024-08-${String(day).padStart(2, "0")}T15:00:00Z`, status, homeTeamId: home, awayTeamId: away, homeGoals: hg, awayGoals: ag };
}

const matches = [
  match("4", 4, "3", "1", 2, 2), // listed out of order on purpose
  match("1", 1, "1", "2", 2, 0),
  match("2", 2, "3", "1", 1, 0),
  match("3", 3, "2", "1", 1, 3),
  match("5", 5, "1", "2", null, null, "scheduled"),
];

describe("teamResults", () => {
  it("gives finished matches from the team's side, oldest first", () => {
    const results = teamResults(matches, "1");
    expect(results.map((r) => r.matchId)).toEqual(["1", "2", "3", "4"]);
    expect(results.map((r) => r.outcome)).toEqual(["W", "L", "W", "D"]);
    expect(results[2]).toMatchObject({ home: false, opponentId: "2", goalsFor: 3, goalsAgainst: 1, points: 3 });
  });

  it("skips scheduled matches", () => {
    expect(teamResults(matches, "2")).toHaveLength(2);
  });
});

describe("summarise", () => {
  it("adds up the record", () => {
    expect(summarise(teamResults(matches, "1"))).toEqual({
      played: 4, won: 2, drawn: 1, lost: 1, goalsFor: 7, goalsAgainst: 4, points: 7, pointsPerMatch: 1.75,
    });
  });

  it("has no points per match without matches", () => {
    expect(summarise([]).pointsPerMatch).toBeNull();
  });
});

describe("rollingPointsPerMatch", () => {
  it("averages the last few matches, or what there is early on", () => {
    // points 3, 0, 3, 1
    expect(rollingPointsPerMatch(teamResults(matches, "1"), 2)).toEqual([3, 1.5, 1.5, 2]);
  });
});

describe("formTable", () => {
  it("ranks by points in recent matches", () => {
    const table = formTable(matches, ["1", "2", "3"], 2);
    // recent 2: team 1 = W, D (4 pts); team 3 = W, D (4 pts) but GD +1 vs team 1's +2; team 2 = L, L
    expect(table.map((r) => r.teamId)).toEqual(["1", "3", "2"]);
    expect(table[0].form).toEqual(["W", "D"]);
    expect(table[0].season.points).toBe(7);
  });
});
