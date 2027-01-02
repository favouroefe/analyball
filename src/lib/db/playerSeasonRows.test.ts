import { describe, expect, it } from "vitest";
import {
  combineTotals,
  fromListedPositionsSelect,
  fromMatchLogSelect,
  fromPlayersSelect,
  fromTotalsSelect,
  withListedPositions,
} from "./playerSeasonRows.ts";

// FICTIONAL rows shaped like the database responses.
const totalsRow = {
  player_id: 70,
  team_id: 1,
  position: "Attacker",
  matches: 10,
  starts: 9,
  minutes: 812,
  last_match_at: "2024-10-27T16:30:00+00:00",
  goals: 6,
  assists: null,
  shots: 30,
  shots_on_target: 14,
  passes: 210,
  passes_completed: 160,
  key_passes: 8,
  tackles: 3,
  interceptions: 1,
  blocks: 0,
  duels: 90,
  duels_won: 40,
  dribbles: 12,
  dribbles_won: 6,
  dribbled_past: null,
  fouls_drawn: 9,
  fouls_committed: 7,
  yellow_cards: 1,
  red_cards: 0,
  penalties_won: null,
  penalties_committed: null,
  penalties_scored: 1,
  penalties_missed: 0,
  penalties_saved: null,
  goals_conceded: 0,
  saves: null,
};

describe("fromTotalsSelect", () => {
  it("reads totals and keeps unknown stats as null", () => {
    const [row] = fromTotalsSelect([totalsRow]);
    expect(row).toMatchObject({ playerId: "70", teamId: "1", position: "Attacker", matches: 10, starts: 9, minutes: 812 });
    expect(row.stats.goals).toBe(6);
    expect(row.stats.assists).toBe(0); // provider null = none, for goals and assists only
    expect(row.stats.dribbledPast).toBeNull(); // other stats: null stays unknown
    expect(row.stats.shotsOnTarget).toBe(14);
  });

  it("treats an unknown position as null and rejects broken rows", () => {
    expect(fromTotalsSelect([{ ...totalsRow, position: "Sweeper" }])[0].position).toBeNull();
    expect(() => fromTotalsSelect([{ ...totalsRow, minutes: -5 }])).toThrow(/minutes/);
    expect(() => fromTotalsSelect(null)).toThrow();
  });
});

describe("fromPlayersSelect", () => {
  it("reads players with optional fields", () => {
    expect(fromPlayersSelect([{ id: 70, name: "A. Example", nationality: null, birth_date: "2000-01-31" }])).toEqual([
      { id: "70", name: "A. Example", nationality: null, birthDate: "2000-01-31" },
    ]);
  });
});

describe("fromMatchLogSelect", () => {
  const match = (id: number, kickoff: string) => ({
    id,
    kickoff,
    matchweek: 3,
    home_team_id: 1,
    away_team_id: 2,
    home_goals: 2,
    away_goals: 1,
  });

  it("puts each match from the player's team's side, newest first", () => {
    const lines = fromMatchLogSelect([
      { team_id: 2, started: true, minutes: 90, goals: null, assists: null, matches: match(10, "2024-08-17T14:00:00+00:00") },
      { team_id: 1, started: false, minutes: 20, goals: 0, assists: 1, matches: match(11, "2024-08-24T14:00:00+00:00") },
    ]);
    expect(lines.map((l) => l.matchId)).toEqual(["11", "10"]);
    expect(lines[1]).toMatchObject({ home: false, opponentId: "1", goalsFor: 1, goalsAgainst: 2, started: true, goals: 0, assists: 0 });
    expect(lines[0]).toMatchObject({ home: true, opponentId: "2", goalsFor: 2, goalsAgainst: 1, started: false, assists: 1 });
  });
});

describe("combineTotals", () => {
  it("adds clubs together and keeps a stat null only if every club's is null", () => {
    const [a] = fromTotalsSelect([totalsRow]);
    const [b] = fromTotalsSelect([{ ...totalsRow, team_id: 2, matches: 5, starts: 2, minutes: 200, goals: 1, assists: null, saves: null }]);
    const total = combineTotals([a, b]);
    expect(total).toMatchObject({ matches: 15, starts: 11, minutes: 1012 });
    expect(total.stats.goals).toBe(7);
    expect(total.stats.assists).toBe(0);
    expect(total.stats.saves).toBeNull();
  });
});

describe("listed positions", () => {
  // FICTIONAL ids.
  it("parses valid positions and skips unknown ones", () => {
    const listed = fromListedPositionsSelect([
      { player_id: 1, position: "Attacker" },
      { player_id: 2, position: null },
      { player_id: 3, position: "Winger" },
    ]);
    expect([...listed]).toEqual([["1", "Attacker"]]);
    expect(() => fromListedPositionsSelect([{ position: "Attacker" }])).toThrow();
  });

  it("prefers the listed position and keeps the per-match one otherwise", () => {
    const rows = [
      { playerId: "1", position: "Midfielder" as const },
      { playerId: "2", position: "Defender" as const },
    ];
    const result = withListedPositions(rows, new Map([["1", "Attacker" as const]]));
    expect(result.map((r) => r.position)).toEqual(["Attacker", "Defender"]);
  });
});
