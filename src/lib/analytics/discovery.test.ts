import { describe, expect, it } from "vitest";
import type { PlayerSeasonRow } from "../db/loadPlayers";
import type { PlayerRating } from "./rating";
import { compareRows, type CompareSide } from "./compare";
import { DEFAULT_FILTERS, filterPlayers, normaliseName, parseFilters, sortPlayers } from "./discovery";

// FICTIONAL players.
function player(id: string, name: string, position: PlayerSeasonRow["position"], teamId: string, minutes: number, goals: number | null): PlayerSeasonRow {
  return {
    playerId: id, teamId, position, matches: 10, starts: 10, minutes, lastMatchAt: "2024-12-01T15:00:00Z",
    stats: { goals, assists: 1 } as PlayerSeasonRow["stats"],
    player: { id, name, nationality: null, birthDate: null }, teamName: `Club ${teamId}`,
  };
}

const rows = [
  player("1", "Åsa Ødegård", "Midfielder", "10", 900, 2),
  player("2", "Ben Striker", "Attacker", "20", 1200, 9),
  player("3", "Cal Keeper", "Goalkeeper", "10", 300, 0),
];
const rating = (id: string, value: number) => ({ playerId: id, rating: value, categories: [] }) as unknown as PlayerRating;

describe("parseFilters", () => {
  it("reads valid params", () => {
    expect(parseFilters({ q: " ben ", position: "Attacker", team: "20", min: "450", sort: "goals" })).toEqual({
      query: "ben", position: "Attacker", teamId: "20", minMinutes: 450, sort: "goals",
    });
  });

  it("falls back to defaults for junk", () => {
    expect(parseFilters({ position: "Striker", team: "abc", min: "123", sort: "drop table" })).toEqual(DEFAULT_FILTERS);
    expect(parseFilters({ q: ["x", "y"] }).query).toBe("x");
  });
});

describe("filterPlayers", () => {
  it("matches names without accents or case", () => {
    expect(normaliseName("Åsa Ødegård")).toBe("asa odegard");
    expect(filterPlayers(rows, { ...DEFAULT_FILTERS, query: "ODEG" }).map((r) => r.playerId)).toEqual(["1"]);
  });

  it("combines position, club and minutes", () => {
    expect(filterPlayers(rows, { ...DEFAULT_FILTERS, teamId: "10" }).map((r) => r.playerId)).toEqual(["1", "3"]);
    expect(filterPlayers(rows, { ...DEFAULT_FILTERS, teamId: "10", minMinutes: 450 }).map((r) => r.playerId)).toEqual(["1"]);
    expect(filterPlayers(rows, { ...DEFAULT_FILTERS, position: "Attacker" }).map((r) => r.playerId)).toEqual(["2"]);
  });
});

describe("sortPlayers", () => {
  it("sorts by rating with unrated players last", () => {
    const sorted = sortPlayers(rows, "rating", { "1": rating("1", 70), "2": rating("2", 60) }, {});
    expect(sorted.map((r) => r.playerId)).toEqual(["1", "2", "3"]);
  });

  it("sorts by goals and by name", () => {
    expect(sortPlayers(rows, "goals", {}, {}).map((r) => r.playerId)).toEqual(["2", "1", "3"]);
    expect(sortPlayers(rows, "name", {}, {}).map((r) => r.player.name)).toEqual(["Åsa Ødegård", "Ben Striker", "Cal Keeper"]);
  });
});

describe("compareRows", () => {
  const side = (minutes: number, goals: number, rate?: number): CompareSide => ({
    matches: 10, minutes, rating: rate === undefined ? undefined : rating("x", rate), impact: undefined,
    stats: { goals, assists: null, shots: null, shotsOnTarget: null, passes: null, passesCompleted: null, keyPasses: null, tackles: null, interceptions: null, duels: null, duelsWon: null, dribbles: null, dribblesWon: null },
  });

  it("marks the better side, and nothing when a value is missing or not ranked", () => {
    const groups = compareRows(side(900, 5, 60), side(1800, 6));
    const find = (label: string, title: string) => groups.find((g) => g.title === title)!.rows.find((r) => r.label === label)!;
    expect(find("Goals", "Season").better).toBe("b");
    const per90 = find("Goals", "Per 90 minutes");
    expect(per90.a).toBeCloseTo(0.5);
    expect(per90.b).toBeCloseTo(0.3);
    expect(per90.better).toBe("a");
    expect(find("Rating", "Analyball scores").better).toBeNull(); // b has no rating
    expect(find("Minutes", "Season").better).toBeNull(); // more minutes isn't "better"
  });

  it("calls values that display the same a tie", () => {
    const rating45 = compareRows(side(900, 1, 45.2), side(900, 1, 44.9))[0].rows[0];
    expect(rating45.better).toBeNull();
  });
});
