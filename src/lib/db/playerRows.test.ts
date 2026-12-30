import { describe, expect, it } from "vitest";
import type { PlayerSeasonStats } from "../providers/types.ts";
import { toPlayerInserts, toPlayerStatInserts } from "./playerRows.ts";

// FICTIONAL data.
function stats(overrides: Partial<PlayerSeasonStats> = {}): PlayerSeasonStats {
  return {
    playerId: "501",
    teamId: "42",
    position: "Defender",
    appearances: 10,
    starts: 9,
    minutes: 810,
    goals: null,
    assists: 1,
    shots: 4,
    shotsOnTarget: 1,
    passes: 500,
    keyPasses: 3,
    tackles: 20,
    interceptions: 12,
    blocks: 5,
    duels: 80,
    duelsWon: 50,
    dribbles: 2,
    dribblesWon: 1,
    foulsDrawn: 6,
    foulsCommitted: 9,
    yellowCards: 2,
    redCards: 0,
    penaltiesScored: null,
    penaltiesMissed: null,
    goalsConceded: 0,
    saves: null,
    ...overrides,
  };
}

const playerIds = new Map([[501, 7]]); // provider id → our id
const teamIds = new Map([[42, 3]]);
const UPDATED = "2026-12-29T12:00:00.000Z";

describe("toPlayerInserts", () => {
  it("converts provider ids to integers and uses database column names", () => {
    expect(toPlayerInserts([{ id: "501", name: "T. Test", nationality: null, birthDate: "1999-05-01" }])).toEqual([
      { api_football_id: 501, name: "T. Test", nationality: null, birth_date: "1999-05-01" },
    ]);
  });

  it("rejects an id that isn't a positive whole number", () => {
    expect(() => toPlayerInserts([{ id: "abc", name: "X", nationality: null, birthDate: null }])).toThrow(
      /Player id "abc"/,
    );
  });
});

describe("toPlayerStatInserts", () => {
  it("points at OUR player and team ids, and keeps nulls", () => {
    const [row] = toPlayerStatInserts([stats()], "premier-league", 2024, playerIds, teamIds, UPDATED);
    expect(row).toMatchObject({
      player_id: 7,
      team_id: 3,
      competition: "premier-league",
      season: 2024,
      shots_on_target: 1,
      duels_won: 50,
      goals: null,
      penalties_scored: null,
      updated_at: UPDATED,
    });
  });

  it("explains what to do when a team hasn't been synced yet", () => {
    expect(() =>
      toPlayerStatInserts([stats({ teamId: "99" })], "premier-league", 2024, playerIds, teamIds, UPDATED),
    ).toThrow("Team 99 is not in the database. Run npm run sync:standings first.");
  });

  it("fails when a player wasn't saved", () => {
    expect(() =>
      toPlayerStatInserts([stats({ playerId: "999" })], "premier-league", 2024, playerIds, teamIds, UPDATED),
    ).toThrow("Player 999 is not in the database.");
  });
});
