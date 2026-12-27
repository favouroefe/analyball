import { describe, expect, it } from "vitest";
import type { StandingsResult } from "../providers/types.ts";
import { fromStandingsSelect, toProviderTeamId, toStandingInserts, toTeamInserts } from "./standingsRows.ts";

// FICTIONAL clubs, shaped like a provider result. Never real data.
const result: StandingsResult = {
  teams: [
    { id: "901", name: "Northbridge FC" },
    { id: "902", name: "Harbour Town" },
  ],
  rows: [
    {
      teamId: "901", position: 1, played: 3, won: 2, drawn: 1, lost: 0,
      goalsFor: 6, goalsAgainst: 2, goalDifference: 4, points: 7, form: ["W", "D", "W"],
    },
    {
      teamId: "902", position: 2, played: 3, won: 0, drawn: 1, lost: 2,
      goalsFor: 2, goalsAgainst: 6, goalDifference: -4, points: 1, form: ["L", "D", "L"],
    },
  ],
  source: { kind: "live", label: "Sample League 2024/25 · test", updatedAt: "2026-12-26T09:00:00.000Z" },
};

// Provider id → our database id, as Supabase would hand back after saving the teams.
const teamIds = new Map([[901, 1], [902, 2]]);

describe("toTeamInserts", () => {
  it("turns provider teams into rows with a numeric provider id", () => {
    expect(toTeamInserts(result.teams)).toEqual([
      { api_football_id: 901, name: "Northbridge FC" },
      { api_football_id: 902, name: "Harbour Town" },
    ]);
  });
});

describe("toProviderTeamId", () => {
  it.each(["", "abc", "4.5", "-3", "0"])("rejects %j", (bad) => {
    expect(() => toProviderTeamId(bad)).toThrow(/not a positive whole number/);
  });
});

describe("toStandingInserts", () => {
  it("maps each row to snake_case columns with our team id", () => {
    const [first] = toStandingInserts(result, "premier-league", 2024, teamIds);
    expect(first).toEqual({
      competition: "premier-league", season: 2024, team_id: 1, position: 1,
      won: 2, drawn: 1, lost: 0, goals_for: 6, goals_against: 2, points: 7,
      form: "WDW", updated_at: "2026-12-26T09:00:00.000Z",
    });
  });

  it("leaves out the columns Postgres generates itself", () => {
    const [first] = toStandingInserts(result, "premier-league", 2024, teamIds);
    expect(first).not.toHaveProperty("played");
    expect(first).not.toHaveProperty("goal_difference");
  });

  it("refuses a row whose team was not saved", () => {
    const missingHarbour = new Map([[901, 1]]);
    expect(() => toStandingInserts(result, "premier-league", 2024, missingHarbour)).toThrow(/provider id 902/);
  });
});

describe("fromStandingsSelect", () => {
  // A FICTIONAL row shaped like Supabase's answer to STANDINGS_SELECT.
  const dbRow = {
    team_id: 1, position: 1, played: 3, won: 2, drawn: 1, lost: 0,
    goals_for: 6, goals_against: 2, goal_difference: 4, points: 7, form: "WDW",
    updated_at: "2026-12-26T09:00:00+00:00", teams: { name: "Northbridge FC" },
  };

  it("converts database rows to our types, with our id as the team id", () => {
    const parsed = fromStandingsSelect([dbRow]);
    expect(parsed.teams).toEqual([{ id: "1", name: "Northbridge FC" }]);
    expect(parsed.rows[0]).toEqual({
      teamId: "1", position: 1, played: 3, won: 2, drawn: 1, lost: 0,
      goalsFor: 6, goalsAgainst: 2, goalDifference: 4, points: 7, form: ["W", "D", "W"],
    });
  });

  it("reports the OLDEST updated_at, so the page never overstates freshness", () => {
    const newer = { ...dbRow, team_id: 2, position: 2, updated_at: "2026-12-26T10:00:00+00:00", teams: { name: "Harbour Town" } };
    expect(fromStandingsSelect([newer, dbRow]).updatedAt).toBe("2026-12-26T09:00:00.000Z");
  });

  it("returns no rows and no date for an empty result", () => {
    expect(fromStandingsSelect([])).toEqual({ teams: [], rows: [], updatedAt: null });
  });

  it("rejects a row without its joined team name", () => {
    expect(() => fromStandingsSelect([{ ...dbRow, teams: null }])).toThrow(/row 1: team name is missing/);
  });

  it("rejects a form string with anything but W, D or L", () => {
    expect(() => fromStandingsSelect([{ ...dbRow, form: "WXD" }])).toThrow(/form should be/);
  });

  it("rejects a number stored as text", () => {
    expect(() => fromStandingsSelect([{ ...dbRow, points: "7" }])).toThrow(/points should be a number/);
  });
});
