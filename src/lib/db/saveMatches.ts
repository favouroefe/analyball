// Save a season's matches to Supabase. Server-side only: needs the SECRET key client.
// Safe to re-run: an upsert on api_football_id updates matches already saved (a score
// arriving, a kickoff moving) instead of duplicating them.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, MatchesResult, Season } from "../providers/types.ts";
import { readIdMap } from "./idMap.ts";
import { toMatchInserts } from "./matchRows.ts";
import { toProviderTeamId } from "./standingsRows.ts";

export async function saveMatches(
  db: SupabaseClient,
  competition: CompetitionKey,
  season: Season,
  result: MatchesResult,
): Promise<number> {
  if (result.matches.length === 0) return 0;

  const providerTeamIds = [...new Set(result.matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]).map(toProviderTeamId))];
  const teams = await db.from("teams").select("id, api_football_id").in("api_football_id", providerTeamIds);
  if (teams.error) throw new Error(`Reading teams failed: ${teams.error.message}`);

  const rows = toMatchInserts(result.matches, competition, season, readIdMap(teams.data, "team"), result.source.updatedAt);
  const saved = await db.from("matches").upsert(rows, { onConflict: "api_football_id" });
  if (saved.error) throw new Error(`Saving matches failed: ${saved.error.message}`);
  return rows.length;
}
