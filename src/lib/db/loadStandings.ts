// Read a league table from Supabase, in the same StandingsResult shape the provider returns,
// so the page can't tell (or care) whether data came from the database or the API.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season, StandingsResult } from "../providers/types.ts";
import { sourceLabel } from "../providers/types.ts";
import { fromStandingsSelect, STANDINGS_SELECT } from "./standingsRows.ts";

/**
 * Returns null when nothing has been synced yet for this competition and season.
 * Throws if the query fails or the rows don't have the expected shape.
 *
 * Pass the PUBLISHABLE-key client: reading needs no more power than that.
 */
export async function loadStandings(
  db: SupabaseClient,
  competition: CompetitionKey,
  season: Season,
): Promise<StandingsResult | null> {
  const { data, error } = await db
    .from("standings")
    .select(STANDINGS_SELECT)
    .eq("competition", competition) // where competition = 'premier-league'
    .eq("season", season) //           and season = 2024
    .order("position"); //             order by position

  if (error) throw new Error(`Reading standings failed: ${error.message}`);

  const { teams, rows, updatedAt } = fromStandingsSelect(data);
  if (rows.length === 0 || updatedAt === null) return null;

  return {
    teams,
    rows,
    source: {
      kind: "live",
      // Only API-Football fills the database today. If a second provider is added,
      // store the origin in the table and read it here instead.
      label: sourceLabel(competition, season, "API-Football"),
      updatedAt,
    },
  };
}
