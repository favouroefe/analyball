import { describe, expect, it } from "vitest";
import { mapMatchPlayers } from "./matchPlayers.ts";

// FICTIONAL data in API-Football's /fixtures/players shape.
type Overrides = { id?: number; minutes?: number | null; substitute?: unknown; position?: string; shots?: [number | null, number | null]; passes?: [number | null, unknown] };

function player(o: Overrides = {}) {
  const [shotsTotal, shotsOn] = o.shots ?? [3, 1];
  const [passesTotal, accuracy] = o.passes ?? [40, "32"];
  return {
    player: { id: o.id ?? 501, name: "A. Example" },
    statistics: [
      {
        games: { minutes: o.minutes === undefined ? 90 : o.minutes, position: o.position ?? "M", rating: "7.1", substitute: o.substitute ?? false },
        offsides: null,
        shots: { total: shotsTotal, on: shotsOn },
        goals: { total: 1, conceded: 0, assists: null, saves: null },
        passes: { total: passesTotal, key: 2, accuracy },
        tackles: { total: 3, blocks: 0, interceptions: 1 },
        duels: { total: 10, won: 6 },
        dribbles: { attempts: 2, success: 1, past: null },
        fouls: { drawn: 1, committed: 2 },
        cards: { yellow: 1, red: 0 },
        penalty: { won: null, commited: null, scored: 0, missed: 0, saved: null },
      },
    ],
  };
}

/** A team block with 11 starters (ids from `firstId`) plus any extra players. */
function team(teamId: number, firstId: number, extra: ReturnType<typeof player>[] = []) {
  const starters = Array.from({ length: 11 }, (_, i) => player({ id: firstId + i }));
  return { team: { id: teamId }, players: [...starters, ...extra] };
}

describe("mapMatchPlayers", () => {
  it("maps every player who played, with no warnings for a normal match", () => {
    const { players, stats, skipped, warnings } = mapMatchPlayers([team(101, 1), team(102, 100)]);
    expect(players).toHaveLength(22);
    expect(stats).toHaveLength(22);
    expect(skipped).toBe(0);
    expect(warnings).toEqual([]);
    expect(stats[0]).toMatchObject({
      playerId: "1",
      teamId: "101",
      position: "Midfielder",
      started: true,
      minutes: 90,
      goals: 1,
      assists: null,
      passes: 40,
      passesCompleted: 32,
      penaltiesCommitted: null,
      offsides: null,
    });
  });

  it("marks substitutes as not started and skips unused ones without a warning", () => {
    const { stats, skipped, warnings } = mapMatchPlayers([
      team(101, 1, [player({ id: 50, substitute: true, minutes: 20 }), player({ id: 51, substitute: true, minutes: null })]),
      team(102, 100),
    ]);
    expect(stats.find((s) => s.playerId === "50")?.started).toBe(false);
    expect(stats.some((s) => s.playerId === "51")).toBe(false);
    expect(skipped).toBe(1);
    expect(warnings).toEqual([]);
  });

  it("translates single-letter positions and warns about unknown ones", () => {
    const { stats, warnings } = mapMatchPlayers([team(101, 1, [player({ id: 50, position: "G", substitute: true }), player({ id: 51, position: "X", substitute: true })]), team(102, 100)]);
    expect(stats.find((s) => s.playerId === "50")?.position).toBe("Goalkeeper");
    expect(stats.find((s) => s.playerId === "51")?.position).toBeNull();
    expect(warnings[0]).toContain('unknown position "X"');
  });

  it("skips contradictions and duplicates with a warning", () => {
    const { stats, skipped, warnings } = mapMatchPlayers([
      team(101, 1, [player({ id: 50, substitute: true, shots: [1, 2] }), player({ id: 51, substitute: true, passes: [10, "11"] })]),
      team(102, 100, [player({ id: 1, substitute: true })]),
    ]);
    expect(stats).toHaveLength(22);
    expect(skipped).toBe(3);
    expect(warnings).toEqual([
      "Player 50: shots on target (2) is more than shots (1), left out",
      "Player 51: completed passes (11) is more than passes (10), left out",
      "Player 1: listed twice, kept the first",
    ]);
  });

  it("notes a team without 11 starters, and a response without 2 teams", () => {
    const short = team(101, 1);
    short.players.pop();
    expect(mapMatchPlayers([short, team(102, 100)]).warnings).toEqual(["Team 101: 10 starters (expected 11)"]);
    expect(mapMatchPlayers([]).warnings).toEqual(["expected 2 teams, got 0"]);
  });

  it("rejects malformed data instead of storing it", () => {
    expect(() => mapMatchPlayers({})).toThrow(/Match players: response should be an array/);
    expect(() => mapMatchPlayers([team(101, 1, [player({ id: 50, passes: [10, "85%"] })])])).toThrow(/passes.accuracy/);
    expect(() => mapMatchPlayers([team(101, 1, [player({ id: 50, substitute: "yes" })])])).toThrow(/substitute/);
  });
});
