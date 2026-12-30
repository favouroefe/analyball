import { describe, expect, it } from "vitest";
import { mapPlayers } from "./players.ts";

// FICTIONAL data, shaped like API-Football's /players response. Real responses are never committed.
const LEAGUE = 39;
const SEASON = 2024;

type Overrides = Record<string, Record<string, unknown> | null>;

function entry(teamId: number, overrides: Overrides = {}, league = { id: LEAGUE, season: SEASON }) {
  return {
    team: { id: teamId, name: "Testford", logo: "https://example.invalid/t.png" },
    league: { ...league, name: "Sample League", country: "Nowhere", logo: "", flag: "" },
    games: { appearences: 20, lineups: 18, minutes: 1600, number: null, position: "Midfielder", rating: "7.1", captain: false },
    shots: { total: 30, on: 12 },
    goals: { total: 5, conceded: 0, assists: 4, saves: null },
    passes: { total: 900, key: 25, accuracy: 40 },
    tackles: { total: 30, blocks: 3, interceptions: 15 },
    duels: { total: 200, won: 110 },
    dribbles: { attempts: 40, success: 22, past: null },
    fouls: { drawn: 20, committed: 15 },
    cards: { yellow: 3, yellowred: null, red: 0 },
    penalty: { won: null, commited: null, scored: 1, missed: 0, saved: null },
    ...overrides,
  };
}

function apiPlayer(id: number, statistics: unknown[]) {
  return {
    player: {
      id,
      name: `T. Player${id}`,
      firstname: "Test",
      lastname: `Player${id}`,
      age: 25,
      birth: { date: "2000-01-31", place: "Sampletown", country: "Nowhere" },
      nationality: "Nowhere",
      height: "180 cm",
      weight: "75 kg",
      injured: false,
      photo: "https://example.invalid/p.png",
    },
    statistics,
  };
}

describe("mapPlayers", () => {
  it("maps a player and their stats into our own field names", () => {
    const { players, stats, skipped, warnings } = mapPlayers([apiPlayer(1, [entry(10)])], LEAGUE, SEASON);

    expect(players).toEqual([{ id: "1", name: "T. Player1", nationality: "Nowhere", birthDate: "2000-01-31" }]);
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({
      playerId: "1",
      teamId: "10",
      position: "Midfielder",
      appearances: 20,
      starts: 18,
      minutes: 1600,
      goals: 5,
      assists: 4,
      shotsOnTarget: 12,
      keyPasses: 25,
      duelsWon: 110,
      dribblesWon: 22,
      saves: null,
    });
    expect(skipped).toBe(0);
    expect(warnings).toEqual([]);
  });

  it("drops personal details that no feature needs", () => {
    const { players } = mapPlayers([apiPlayer(1, [entry(10)])], LEAGUE, SEASON);
    expect(Object.keys(players[0]).sort()).toEqual(["birthDate", "id", "name", "nationality"]);
  });

  it("keeps null as null instead of turning it into 0", () => {
    const data = [apiPlayer(1, [entry(10, { goals: { total: null, assists: null, conceded: 0, saves: null } })])];
    const { stats } = mapPlayers(data, LEAGUE, SEASON);
    expect(stats[0].goals).toBeNull();
    expect(stats[0].assists).toBeNull();
  });

  it("treats a missing stats group as all-null", () => {
    const { stats } = mapPlayers([apiPlayer(1, [entry(10, { dribbles: null })])], LEAGUE, SEASON);
    expect(stats[0].dribbles).toBeNull();
    expect(stats[0].dribblesWon).toBeNull();
  });

  it("skips entries without minutes, and players with no entries left", () => {
    const unused = { games: { appearences: 0, lineups: 0, minutes: 0, position: "Defender" } };
    const blank = { games: { appearences: null, lineups: null, minutes: null, position: "Defender" } };
    const data = [apiPlayer(1, [entry(10, unused)]), apiPlayer(2, [entry(10, blank)])];

    const { players, stats, skipped, warnings } = mapPlayers(data, LEAGUE, SEASON);
    expect(players).toEqual([]);
    expect(stats).toEqual([]);
    expect(skipped).toBe(2);
    expect(warnings).toEqual([]); // expected, so not worth a warning
  });

  it("keeps one row per club for a player who moved mid-season", () => {
    const unusedAtSecondClub = { games: { appearences: 0, lineups: 0, minutes: 0, position: "Attacker" } };
    const data = [apiPlayer(1, [entry(10), entry(20), entry(30, unusedAtSecondClub)])];

    const { players, stats, skipped } = mapPlayers(data, LEAGUE, SEASON);
    expect(players).toHaveLength(1);
    expect(stats.map((s) => s.teamId)).toEqual(["10", "20"]);
    expect(skipped).toBe(1);
  });

  it("ignores entries from other leagues or seasons", () => {
    const data = [apiPlayer(1, [entry(10, {}, { id: 140, season: SEASON }), entry(10, {}, { id: LEAGUE, season: 2023 })])];
    const { players, stats, skipped } = mapPlayers(data, LEAGUE, SEASON);
    expect(players).toEqual([]);
    expect(stats).toEqual([]);
    expect(skipped).toBe(0);
  });

  it('normalises "Forward" to "Attacker" and warns about unknown positions', () => {
    const forward = { games: { appearences: 5, lineups: 2, minutes: 300, position: "Forward" } };
    const odd = { games: { appearences: 5, lineups: 2, minutes: 300, position: "Sweeper" } };
    const { stats, warnings } = mapPlayers([apiPlayer(1, [entry(10, forward)]), apiPlayer(2, [entry(10, odd)])], LEAGUE, SEASON);

    expect(stats.map((s) => s.position)).toEqual(["Attacker", null]);
    expect(warnings).toEqual(['Player 2: unknown position "Sweeper", stored as null']);
  });

  it("skips an entry whose numbers contradict each other, with a warning", () => {
    const impossible = { shots: { total: 10, on: 12 } };
    const { stats, skipped, warnings } = mapPlayers([apiPlayer(1, [entry(10, impossible)])], LEAGUE, SEASON);
    expect(stats).toEqual([]);
    expect(skipped).toBe(1);
    expect(warnings).toEqual(["Player 1, team 10: shots on target 12 > shots 10; skipped"]);
  });

  it("skips a duplicate player/team entry so one page can't save the same row twice", () => {
    const { stats, warnings } = mapPlayers([apiPlayer(1, [entry(10), entry(10)])], LEAGUE, SEASON);
    expect(stats).toHaveLength(1);
    expect(warnings).toEqual(["Player 1, team 10: duplicate entry; skipped"]);
  });

  it("stores an unreadable birth date or blank nationality as null", () => {
    const person = apiPlayer(1, [entry(10)]);
    person.player.birth.date = "31/01/2000";
    person.player.nationality = " ";
    const { players } = mapPlayers([person], LEAGUE, SEASON);
    expect(players[0]).toMatchObject({ birthDate: null, nationality: null });
  });

  it("rejects values of the wrong type instead of guessing", () => {
    expect(() => mapPlayers({}, LEAGUE, SEASON)).toThrow(/response should be an array/);
    expect(() => mapPlayers([apiPlayer(1, [entry(10, { goals: { total: "5" } })])], LEAGUE, SEASON)).toThrow(
      /goals\.total should be a whole number/,
    );
    expect(() => mapPlayers([apiPlayer(1, [entry(10, { cards: { yellow: -1 } })])], LEAGUE, SEASON)).toThrow(
      /cards\.yellow/,
    );
  });
});
