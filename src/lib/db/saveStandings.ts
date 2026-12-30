// Save a standings result to Supabase. Server-side only: needs the SECRET key client,
// because only the secret key (service_role) is allowed to write.
//
// Safe to re-run: both steps are upserts keyed on the tables' unique columns,
// so a second run updates the same rows instead of adding duplicates.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season, StandingsResult } from "../providers/types.ts";
import { readIdMap } from "./idMap.ts";
import { toStandingInserts, toTeamInserts } from "./standingsRows.ts";

export interface SaveSummary {
  teams: number;
  rows: number;
}

export async function saveStandings(
  db: SupabaseClient,
  competition: CompetitionKey,
  season: Season,
  result: StandingsResult,
): Promise<SaveSummary> {
  // Step 1: teams. Insert new clubs, update names of existing ones, and get our ids back.
  const teams = await db
    .from("teams")
    .upsert(toTeamInserts(result.teams), { onConflict: "api_football_id" })
    .select("id, api_football_id");
  if (teams.error) throw new Error(`Saving teams failed: ${teams.error.message}`);
  const teamIds = readIdMap(teams.data, "team");

  // Step 2: standings, pointing at those ids.
  // If this step fails, step 1 is harmless: re-running the sync repeats it safely.
  const rows = toStandingInserts(result, competition, season, teamIds);
  const standings = await db.from("standings").upsert(rows, { onConflict: "competition,season,team_id" });
  if (standings.error) throw new Error(`Saving standings failed: ${standings.error.message}`);

  return { teams: teamIds.size, rows: rows.length };
}
