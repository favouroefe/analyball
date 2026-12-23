import { describe, expect, it } from "vitest";
import { buildStandings, rankScorersPer90, summariseLeague } from "@/lib/analytics/standings";
import type { Player, TeamRecord } from "@/types/football";

// Small helper so each test only spells out the fields it cares about.
function record(overrides: Partial<TeamRecord> & { teamId: string }): TeamRecord {
  return { won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, form: [], ...overrides };
}

function player(overrides: Partial<Player> & { id: string }): Player {
  return {
    name: overrides.id,
    teamId: "t",
    position: "FW",
    appearances: 10,
    minutesPlayed: 900,
    goals: 0,
    assists: 0,
    ...overrides,
  };
}

describe("buildStandings", () => {
  it("awards 3 points for a win and 1 for a draw", () => {
    const [row] = buildStandings([record({ teamId: "a", won: 2, drawn: 1, lost: 1 })]);
    expect(row.points).toBe(7);
    expect(row.played).toBe(4);
  });

  it("orders teams by points", () => {
    const table = buildStandings([
      record({ teamId: "low", won: 1 }),
      record({ teamId: "high", won: 3 }),
    ]);
    expect(table.map((r) => r.teamId)).toEqual(["high", "low"]);
    expect(table.map((r) => r.position)).toEqual([1, 2]);
  });

  it("breaks a points tie on goal difference, then goals scored", () => {
    const table = buildStandings([
      record({ teamId: "a", won: 1, goalsFor: 2, goalsAgainst: 1 }), // GD +1
      record({ teamId: "b", won: 1, goalsFor: 5, goalsAgainst: 2 }), // GD +3
      record({ teamId: "c", won: 1, goalsFor: 4, goalsAgainst: 1 }), // GD +3, fewer scored
    ]);
    expect(table.map((r) => r.teamId)).toEqual(["b", "c", "a"]);
  });

  it("does not modify the input array", () => {
    const input = [record({ teamId: "z", won: 0 }), record({ teamId: "a", won: 5 })];
    buildStandings(input);
    expect(input[0].teamId).toBe("z");
  });
});

describe("summariseLeague", () => {
  it("counts each match once, not once per team", () => {
    // One match: a beat b 2-1
    const summary = summariseLeague([
      record({ teamId: "a", won: 1, goalsFor: 2, goalsAgainst: 1 }),
      record({ teamId: "b", lost: 1, goalsFor: 1, goalsAgainst: 2 }),
    ]);
    expect(summary.matchesPlayed).toBe(1);
    expect(summary.totalGoals).toBe(3);
    expect(summary.goalsPerMatch).toBe(3);
    expect(summary.drawRate).toBe(0);
  });

  it("returns null rates when no matches have been played", () => {
    const summary = summariseLeague([record({ teamId: "a" })]);
    expect(summary.goalsPerMatch).toBeNull();
    expect(summary.drawRate).toBeNull();
  });
});

describe("rankScorersPer90", () => {
  it("excludes players below the minutes threshold", () => {
    const ranked = rankScorersPer90(
      [player({ id: "sub", goals: 3, minutesPlayed: 210 }), player({ id: "regular", goals: 9 })],
      450,
    );
    expect(ranked.map((r) => r.player.id)).toEqual(["regular"]);
  });

  it("ranks by rate, not raw goals", () => {
    const ranked = rankScorersPer90(
      [
        player({ id: "more-goals", goals: 10, minutesPlayed: 1800 }), // 0.5 per 90
        player({ id: "better-rate", goals: 6, minutesPlayed: 900 }), // 0.6 per 90
      ],
      450,
    );
    expect(ranked[0].player.id).toBe("better-rate");
    expect(ranked[0].goalsPer90).toBeCloseTo(0.6);
  });
});
