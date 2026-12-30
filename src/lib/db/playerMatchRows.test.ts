import { describe, expect, it } from "vitest";
import type { PlayerMatchStats } from "../providers/types.ts";
import type { SyncMatch } from "./loadSyncMatches.ts";
import { toPlayerMatchStatInserts } from "./playerMatchRows.ts";

// FICTIONAL data.
const match: SyncMatch = { id: 7, providerId: "9001", kickoff: "2024-08-17T14:00:00+00:00", homeTeamId: 1, awayTeamId: 2 };
const playerIds = new Map([[501, 70]]);
const teamIds = new Map([
  [101, 1],
  [102, 2],
  [103, 3],
]);

function stats(overrides: Partial<PlayerMatchStats> = {}): PlayerMatchStats {
  return {
    playerId: "501",
    teamId: "101",
    position: "Midfielder",
    started: true,
    minutes: 90,
    goals: 1,
    assists: null,
    shots: 3,
    shotsOnTarget: 1,
    offsides: null,
    passes: 40,
    passesCompleted: 32,
    keyPasses: 2,
    tackles: 3,
    interceptions: 1,
    blocks: 0,
    duels: 10,
    duelsWon: 6,
    dribbles: 2,
    dribblesWon: 1,
    dribbledPast: null,
    foulsDrawn: 1,
    foulsCommitted: 2,
    yellowCards: 1,
    redCards: 0,
    penaltiesWon: null,
    penaltiesCommitted: null,
    penaltiesScored: 0,
    penaltiesMissed: 0,
    penaltiesSaved: null,
    goalsConceded: 0,
    saves: null,
    ...overrides,
  };
}

describe("toPlayerMatchStatInserts", () => {
  it("swaps provider ids for ours and keeps nulls as nulls", () => {
    const [row] = toPlayerMatchStatInserts([stats()], match, playerIds, teamIds, "2026-12-29T10:00:00.000Z");
    expect(row).toMatchObject({ match_id: 7, player_id: 70, team_id: 1, passes_completed: 32, assists: null, updated_at: "2026-12-29T10:00:00.000Z" });
  });

  it("refuses a player listed for a team that isn't in the match", () => {
    expect(() => toPlayerMatchStatInserts([stats({ teamId: "103" })], match, playerIds, teamIds, "x")).toThrow(/isn't playing/);
  });

  it("refuses a player that wasn't saved", () => {
    expect(() => toPlayerMatchStatInserts([stats({ playerId: "999" })], match, playerIds, teamIds, "x")).toThrow(/Player 999/);
  });
});
