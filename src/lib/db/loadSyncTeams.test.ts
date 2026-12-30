import { describe, expect, it } from "vitest";
import { toSyncTeams } from "./loadSyncTeams.ts";

// FICTIONAL teams.
describe("toSyncTeams", () => {
  it("sorts by the provider's id, so team N is the same team on every run", () => {
    const rows = [
      { teams: { api_football_id: 50, name: "Testford" } },
      { teams: { api_football_id: 33, name: "Sample City" } },
      { teams: { api_football_id: 42, name: "Mockham" } },
    ];
    expect(toSyncTeams(rows)).toEqual([
      { providerId: "33", name: "Sample City" },
      { providerId: "42", name: "Mockham" },
      { providerId: "50", name: "Testford" },
    ]);
  });

  it("rejects rows without the joined team", () => {
    expect(() => toSyncTeams([{ teams: null }])).toThrow(/without teams/);
    expect(() => toSyncTeams(null)).toThrow(/no rows/);
  });
});
