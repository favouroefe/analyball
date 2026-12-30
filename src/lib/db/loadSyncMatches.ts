// The matches a per-match sync walks through, in a FIXED order.
// Resume progress is "N matches done", so match N must be the same match on every run:
// sort by kickoff, then by the provider's id to break ties (matches share kickoff times).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season } from "../providers/types.ts";
import { isRecord } from "../providers/apiFootball/guards.ts";

export interface SyncMatch {
  /** Our database id. */
  id: number;
  /** The provider's match id, as a string (like everywhere outside the database). */
  providerId: string;
  kickoff: string;
  /** Our database ids of the two teams, to check every player row belongs to one of them. */
  homeTeamId: number;
  awayTeamId: number;
}

/** Parse rows from `matches`, then sort them. Pure, so it's tested directly. */
export function toSyncMatches(data: unknown): SyncMatch[] {
  if (!Array.isArray(data)) throw new Error("Reading matches returned no rows");
  const matches = data.map((row: unknown): SyncMatch => {
    if (
      !isRecord(row) ||
      typeof row.id !== "number" ||
      typeof row.api_football_id !== "number" ||
      typeof row.kickoff !== "string" ||
      Number.isNaN(Date.parse(row.kickoff)) ||
      typeof row.home_team_id !== "number" ||
      typeof row.away_team_id !== "number"
    ) {
      throw new Error("Reading matches returned a row without id/api_football_id/kickoff/team ids");
    }
    return {
      id: row.id,
      providerId: String(row.api_football_id),
      kickoff: row.kickoff,
      homeTeamId: row.home_team_id,
      awayTeamId: row.away_team_id,
    };
  });
  return matches.sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff) || Number(a.providerId) - Number(b.providerId));
}

/** Finished matches in this competition and season (from the fixtures sync), oldest first. */
export async function loadSyncMatches(db: SupabaseClient, competition: CompetitionKey, season: Season): Promise<SyncMatch[]> {
  const { data, error } = await db
    .from("matches")
    .select("id, api_football_id, kickoff, home_team_id, away_team_id")
    .eq("competition", competition)
    .eq("season", season)
    .eq("status", "finished");
  if (error) throw new Error(`Reading matches failed: ${error.message}`);
  return toSyncMatches(data);
}
