import { describe, expect, it } from "vitest";
import { mapStandings, parseForm } from "@/lib/providers/apiFootball/standings";

// FICTIONAL test data shaped exactly like API-Football's /standings response.
// Real API responses are never committed (provider Terms not yet checked); the
// real table is checked locally with `npm run api:standings` instead.

interface RowInput {
  rank: number;
  id: number;
  name: string;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  form?: string | null;
}

function apiRow({ rank, id, name, w, d, l, gf, ga, form = "WDLWW" }: RowInput) {
  return {
    rank,
    team: { id, name, logo: "https://example.invalid/logo.png" },
    points: w * 3 + d,
    goalsDiff: gf - ga,
    group: "Sample League",
    form,
    status: "same",
    description: null,
    all: { played: w + d + l, win: w, draw: d, lose: l, goals: { for: gf, against: ga } },
    home: {}, // present in the real response; we don't use it yet
    away: {},
    update: "2026-12-20T00:00:00+00:00",
  };
}

function apiResponse(rows: unknown[]) {
  return [{ league: { id: 999, name: "Sample League", season: 2024, standings: [rows] } }];
}

const northbridge = apiRow({ rank: 1, id: 901, name: "Northbridge FC", w: 10, d: 2, l: 2, gf: 31, ga: 12, form: "WWDWW" });
const harbour = apiRow({ rank: 2, id: 902, name: "Harbour City", w: 9, d: 2, l: 3, gf: 27, ga: 15, form: "DWWLW" });

describe("mapStandings", () => {
  it("maps API rows to our StandingsRow and team types, in table order", () => {
    const { teams, rows } = mapStandings(apiResponse([northbridge, harbour]));

    expect(teams).toEqual([
      { id: "901", name: "Northbridge FC" },
      { id: "902", name: "Harbour City" },
    ]);
    expect(rows[0]).toEqual({
      teamId: "901",
      position: 1,
      played: 14,
      won: 10,
      drawn: 2,
      lost: 2,
      goalsFor: 31,
      goalsAgainst: 12,
      goalDifference: 19,
      points: 32,
      form: ["W", "W", "D", "W", "W"],
    });
    expect(rows.map((row) => row.position)).toEqual([1, 2]);
  });

  it("says which club has a missing field", () => {
    const broken = { ...harbour, all: { ...harbour.all, win: undefined } };

    expect(() => mapStandings(apiResponse([northbridge, broken]))).toThrow(/row 2 \(Harbour City\)\.all\.win/);
  });

  it("rejects a rank that is text instead of a number", () => {
    const broken = { ...northbridge, rank: "1" };

    expect(() => mapStandings(apiResponse([broken]))).toThrow(/rank should be a number/);
  });

  it("rejects rows whose numbers don't add up", () => {
    const broken = { ...northbridge, all: { ...northbridge.all, played: 15 } };

    expect(() => mapStandings(apiResponse([broken]))).toThrow(/≠ played/);
  });

  it("rejects a goal difference that doesn't match the goals", () => {
    const broken = { ...northbridge, goalsDiff: 5 };

    expect(() => mapStandings(apiResponse([broken]))).toThrow(/goal difference/);
  });

  it("rejects cup-style responses with several groups", () => {
    const cup = [{ league: { standings: [[northbridge], [harbour]] } }];

    expect(() => mapStandings(cup)).toThrow(/single league table/);
  });

  it("rejects responses that aren't a single league", () => {
    expect(() => mapStandings([])).toThrow(/exactly one league/);
    expect(() => mapStandings({ league: {} })).toThrow(/exactly one league/);
    expect(() => mapStandings(apiResponse([]))).toThrow(/empty/);
  });

  it("uses our error type so callers can handle it like other provider errors", () => {
    expect(() => mapStandings(null)).toThrow(expect.objectContaining({ kind: "invalid-response" }));
  });
});

describe("parseForm", () => {
  it("turns API-Football's newest-first string into oldest-first", () => {
    // Real check: Arsenal 2024 raw "WWDLD" = fixtures D, L, D, W, W in date order.
    expect(parseForm("WWDLD", "test")).toEqual(["D", "L", "D", "W", "W"]);
  });

  it("keeps only the five most recent results", () => {
    // Newest first: "L" is the latest match, "D" the oldest (dropped as the 7th-newest).
    expect(parseForm("LWWWWWD", "test")).toEqual(["W", "W", "W", "W", "L"]);
  });

  it("treats missing form (start of a season) as no results yet", () => {
    expect(parseForm(null, "test")).toEqual([]);
    expect(parseForm("", "test")).toEqual([]);
  });

  it("rejects letters other than W, D and L", () => {
    expect(() => parseForm("WWXDL", "test")).toThrow(/contains "X"/);
  });
});
