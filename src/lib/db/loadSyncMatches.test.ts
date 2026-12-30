import { describe, expect, it } from "vitest";
import { toSyncMatches } from "./loadSyncMatches.ts";

// FICTIONAL rows, shaped like the `matches` select.
const row = (id: number, apiId: number, kickoff: string) => ({ id, api_football_id: apiId, kickoff, home_team_id: 1, away_team_id: 2 });

describe("toSyncMatches", () => {
  it("orders by kickoff, then provider id for matches at the same time", () => {
    const sorted = toSyncMatches([
      row(1, 30, "2024-08-18T15:00:00+00:00"),
      row(2, 20, "2024-08-17T14:00:00+00:00"),
      row(3, 10, "2024-08-17T14:00:00+00:00"),
    ]);
    expect(sorted.map((m) => m.providerId)).toEqual(["10", "20", "30"]);
    expect(sorted[0]).toEqual({ id: 3, providerId: "10", kickoff: "2024-08-17T14:00:00+00:00", homeTeamId: 1, awayTeamId: 2 });
  });

  it("rejects rows it can't trust", () => {
    expect(() => toSyncMatches(null)).toThrow(/no rows/);
    expect(() => toSyncMatches([{ ...row(1, 10, "x") }])).toThrow(/without/);
  });
});
