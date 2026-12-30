// The teams a per-team sync walks through, in a FIXED order.
// Resume progress is "N teams done", which only means something if team N is the same
// team on every run, so we sort by the provider's id (it never changes), not by
// league position (which does).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season } from "../providers/types.ts";
import { isRecord } from "../providers/apiFootball/guards.ts";

export interface SyncTeam {
  /** The provider's team id, as a string (like everywhere outside the database). */
  providerId: string;
  name: string;
}

/** Parse rows from `standings` joined to `teams`, then sort them. Pure, so it's tested directly. */
export function toSyncTeams(data: unknown): SyncTeam[] {
  if (!Array.isArray(data)) throw new Error("Reading teams returned no rows");
  const teams = data.map((row: unknown) => {
    const team = isRecord(row) ? row.teams : undefined;
    if (!isRecord(team) || typeof team.api_football_id !== "number" || typeof team.name !== "string") {
      throw new Error("Reading teams returned a row without teams.api_football_id/name");
    }
    return { id: team.api_football_id, name: team.name };
  });
  teams.sort((a, b) => a.id - b.id);
  return teams.map((team) => ({ providerId: String(team.id), name: team.name }));
}

/** Teams in this competition and season (from the standings sync), in a fixed order. */
export async function loadSyncTeams(db: SupabaseClient, competition: CompetitionKey, season: Season): Promise<SyncTeam[]> {
  const { data, error } = await db
    .from("standings")
    .select("teams(api_football_id, name)")
    .eq("competition", competition)
    .eq("season", season);
  if (error) throw new Error(`Reading teams failed: ${error.message}`);
  return toSyncTeams(data);
}
