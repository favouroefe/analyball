import { describe, expect, it } from "vitest";
import type { Match } from "../providers/types.ts";
import { toMatchInserts } from "./matchRows.ts";

// FICTIONAL data.
const match: Match = {
  id: "9001",
  matchweek: 3,
  kickoff: "2024-08-17T14:00:00.000Z",
  status: "finished",
  homeTeamId: "101",
  awayTeamId: "102",
  homeGoals: 2,
  awayGoals: 1,
};
const teamIds = new Map([
  [101, 1],
  [102, 2],
]);

describe("toMatchInserts", () => {
  it("swaps provider team ids for ours and keeps everything else", () => {
    expect(toMatchInserts([match], "premier-league", 2024, teamIds, "2026-12-29T10:00:00.000Z")).toEqual([
      {
        api_football_id: 9001,
        competition: "premier-league",
        season: 2024,
        matchweek: 3,
        kickoff: "2024-08-17T14:00:00.000Z",
        status: "finished",
        home_team_id: 1,
        away_team_id: 2,
        home_goals: 2,
        away_goals: 1,
        updated_at: "2026-12-29T10:00:00.000Z",
      },
    ]);
  });

  it("says what to run when a team isn't in the database", () => {
    expect(() => toMatchInserts([{ ...match, awayTeamId: "999" }], "premier-league", 2024, teamIds, "x")).toThrow(
      /Team 999 .*sync:standings/,
    );
  });
});
