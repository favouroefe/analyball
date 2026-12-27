// Save a standings result to Supabase. Server-side only: needs the SECRET key client,
// because only the secret key (service_role) is allowed to write.
//
// Safe to re-run: both steps are upserts keyed on the tables' unique columns,
// so a second run updates the same rows instead of adding duplicates.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season, StandingsResult } from "../providers/types.ts";
import { isRecord } from "../providers/apiFootball/guards.ts";
import { toStandingInserts, toTeamInserts } from "./standingsRows.ts";

export interface SaveSummary {
  teams: number;
  rows: number;
}

/** Turn the rows Supabase returns from the teams upsert into provider id → our id. */
function readTeamIds(data: unknown): Map<number, number> {
  if (!Array.isArray(data)) throw new Error("Saving teams returned no rows");
  const ids = new Map<number, number>();
  for (const row of data) {
    if (!isRecord(row) || typeof row.id !== "number" || typeof row.api_football_id !== "number") {
      throw new Error("Saving teams returned a row without id/api_football_id");
    }
    ids.set(row.api_football_id, row.id);
  }
  return ids;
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
  const teamIds = readTeamIds(teams.data);

  // Step 2: standings, pointing at those ids.
  // If this step fails, step 1 is harmless: re-running the sync repeats it safely.
  const rows = toStandingInserts(result, competition, season, teamIds);
  const standings = await db.from("standings").upsert(rows, { onConflict: "competition,season,team_id" });
  if (standings.error) throw new Error(`Saving standings failed: ${standings.error.message}`);

  return { teams: teamIds.size, rows: rows.length };
}
