import { describe, expect, it } from "vitest";
import type { PlayerSeasonRow } from "../db/loadPlayers";
import type { PlayerRating } from "./rating";
import { compareRows, type CompareSide } from "./compare";
import { DEFAULT_FILTERS, filterPlayers, filtersToQuery, normaliseName, pageNumbers, pageSlice, parseFilters, sortPlayers } from "./discovery";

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
    expect(parseFilters({ q: " ben ", position: "Attacker", team: "20", min: "450", sort: "goals", page: "3" })).toEqual({
      query: "ben", position: "Attacker", teamId: "20", minMinutes: 450, sort: "goals", page: 3,
    });
  });

  it("falls back to defaults for junk", () => {
    expect(parseFilters({ position: "Striker", team: "abc", min: "123", sort: "drop table", page: "1.5" })).toEqual(DEFAULT_FILTERS);
    expect(parseFilters({ q: ["x", "y"] }).query).toBe("x");
    expect(parseFilters({ page: "0" }).page).toBe(1);
    expect(parseFilters({ page: "-2" }).page).toBe(1);
    expect(parseFilters({ page: "99999" }).page).toBe(1);
  });
});

describe("filtersToQuery", () => {
  it("writes only what differs from the defaults", () => {
    expect(filtersToQuery(DEFAULT_FILTERS)).toBe("");
    expect(filtersToQuery({ ...DEFAULT_FILTERS, query: "son heung", position: "Attacker", page: 2 })).toBe("?q=son+heung&position=Attacker&page=2");
  });

  it("round-trips through parseFilters", () => {
    const filters = { ...DEFAULT_FILTERS, teamId: "10", minMinutes: 900, sort: "goals" as const, page: 4 };
    expect(parseFilters(Object.fromEntries(new URLSearchParams(filtersToQuery(filters))))).toEqual(filters);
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

describe("pageSlice", () => {
  it("cuts 504 rows into 11 pages of 50", () => {
    expect(pageSlice(504, 1)).toEqual({ page: 1, pageCount: 11, start: 0, end: 50 });
    expect(pageSlice(504, 11)).toEqual({ page: 11, pageCount: 11, start: 500, end: 504 });
  });

  it("clamps a page past the end to the last page", () => {
    expect(pageSlice(120, 9).page).toBe(3);
  });

  it("has one empty page when nothing matches", () => {
    expect(pageSlice(0, 4)).toEqual({ page: 1, pageCount: 1, start: 0, end: 0 });
  });
});

describe("pageNumbers", () => {
  it("lists every page when there are few", () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it("collapses runs into gaps", () => {
    expect(pageNumbers(6, 11)).toEqual([1, "gap", 5, 6, 7, "gap", 11]);
    expect(pageNumbers(1, 11)).toEqual([1, 2, "gap", 11]);
    expect(pageNumbers(11, 11)).toEqual([1, "gap", 10, 11]);
  });

  it("fills a one-page gap instead of showing an ellipsis", () => {
    expect(pageNumbers(3, 11)).toEqual([1, 2, 3, 4, "gap", 11]);
    expect(pageNumbers(9, 11)).toEqual([1, "gap", 8, 9, 10, 11]);
  });
});
