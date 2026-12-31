// Read a season's matches (fixtures and results) for the team pages.
// Pass the PUBLISHABLE-key client.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, MatchStatus, Season } from "../providers/types.ts";
import { isRecord } from "../providers/apiFootball/guards.ts";
import type { SeasonMatch } from "../analytics/teamForm.ts";
import { loadTeamNames, selectAll } from "./loadPlayers.ts";

export const MATCHES_SELECT = "id, matchweek, kickoff, status, home_team_id, away_team_id, home_goals, away_goals";

const STATUSES: readonly MatchStatus[] = ["scheduled", "live", "finished", "postponed", "cancelled"];

export interface SeasonMatches {
  matches: SeasonMatch[];
  /** Our team id → name, for every team in the season. */
  teamNames: Record<string, string>;
}

function fail(field: string): never {
  throw new Error(`Matches: ${field} is missing or has the wrong type`);
}

function intOrNull(row: Record<string, unknown>, key: string): number | null {
  const value = row[key];
  if (value === null) return null;
  return typeof value === "number" && Number.isInteger(value) ? value : fail(key);
}

/** Pure: validate the rows Supabase returned for MATCHES_SELECT, oldest first. */
export function fromMatchesSelect(data: unknown): SeasonMatch[] {
  if (!Array.isArray(data)) throw new Error("Matches: expected a list of rows");
  return data
    .map((row: unknown): SeasonMatch => {
      if (!isRecord(row)) throw new Error("Matches: a row is not an object");
      const id = intOrNull(row, "id") ?? fail("id");
      const home = intOrNull(row, "home_team_id") ?? fail("home_team_id");
      const away = intOrNull(row, "away_team_id") ?? fail("away_team_id");
      const status = STATUSES.find((s) => s === row.status) ?? fail("status");
      if (typeof row.kickoff !== "string") fail("kickoff");
      return {
        id: String(id),
        matchweek: intOrNull(row, "matchweek"),
        kickoff: row.kickoff,
        status,
        homeTeamId: String(home),
        awayTeamId: String(away),
        homeGoals: intOrNull(row, "home_goals"),
        awayGoals: intOrNull(row, "away_goals"),
      };
    })
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff) || Number(a.id) - Number(b.id));
}

export async function loadSeasonMatches(db: SupabaseClient, competition: CompetitionKey, season: Season): Promise<SeasonMatches> {
  const [data, names] = await Promise.all([
    selectAll("matches", (from, to) =>
      db.from("matches").select(MATCHES_SELECT).eq("competition", competition).eq("season", season).order("id").range(from, to),
    ),
    loadTeamNames(db),
  ]);
  const matches = fromMatchesSelect(data);
  // Only the teams that play in this season.
  const teamIds = new Set(matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
  const teamNames = Object.fromEntries([...teamIds].map((id) => [id, names.get(id) ?? "Unknown club"]));
  return { matches, teamNames };
}
