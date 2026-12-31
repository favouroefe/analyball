import { describe, expect, it } from "vitest";
import { fromMatchesSelect } from "./loadMatches";

// FICTIONAL rows, shaped like Supabase's response.
const row = (id: number, kickoff: string, extra: Record<string, unknown> = {}) => ({
  id, matchweek: 1, kickoff, status: "finished", home_team_id: 10, away_team_id: 20, home_goals: 2, away_goals: 1, ...extra,
});

describe("fromMatchesSelect", () => {
  it("converts rows to our ids and sorts by kickoff", () => {
    const matches = fromMatchesSelect([row(2, "2024-08-20T14:00:00+00:00"), row(1, "2024-08-17T14:00:00+00:00")]);
    expect(matches.map((m) => m.id)).toEqual(["1", "2"]);
    expect(matches[0]).toEqual({
      id: "1", matchweek: 1, kickoff: "2024-08-17T14:00:00+00:00", status: "finished",
      homeTeamId: "10", awayTeamId: "20", homeGoals: 2, awayGoals: 1,
    });
  });

  it("keeps unplayed matches with null goals", () => {
    const [m] = fromMatchesSelect([row(1, "2025-05-25T15:00:00+00:00", { status: "scheduled", home_goals: null, away_goals: null })]);
    expect(m).toMatchObject({ status: "scheduled", homeGoals: null, awayGoals: null });
  });

  it("rejects unknown statuses and bad fields", () => {
    expect(() => fromMatchesSelect([row(1, "2024-08-17", { status: "abandoned" })])).toThrow(/status/);
    expect(() => fromMatchesSelect([row(1, "2024-08-17", { home_goals: "2" })])).toThrow(/home_goals/);
    expect(() => fromMatchesSelect({})).toThrow();
  });
});
