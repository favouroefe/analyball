// Save one match's player stats to Supabase. Server-side only: needs the SECRET key client.
// Safe to re-run: stats are an upsert on (match_id, player_id).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { MatchPlayersResult } from "../providers/types.ts";
import { readIdMap } from "./idMap.ts";
import type { SyncMatch } from "./loadSyncMatches.ts";
import { toPlayerMatchStatInserts } from "./playerMatchRows.ts";
import { toProviderId, toProviderTeamId } from "./standingsRows.ts";

export async function savePlayerMatchStats(db: SupabaseClient, match: SyncMatch, result: MatchPlayersResult): Promise<number> {
  if (result.matchId !== match.providerId) {
    throw new Error(`Asked for match ${match.providerId} but got data for match ${result.matchId}`);
  }
  if (result.stats.length === 0) return 0;

  // Step 1: add players we haven't seen yet. `ignoreDuplicates` leaves existing players
  // untouched, so the nationality and birth date from the players sync are never wiped
  // (match data only has a name).
  const providerPlayerIds = result.players.map((p) => toProviderId(p.id, "Player"));
  const added = await db
    .from("players")
    .upsert(
      result.players.map((p) => ({ api_football_id: toProviderId(p.id, "Player"), name: p.name })),
      { onConflict: "api_football_id", ignoreDuplicates: true },
    );
  if (added.error) throw new Error(`Saving players failed: ${added.error.message}`);

  // Step 2: our ids for every player and team in this match.
  const players = await db.from("players").select("id, api_football_id").in("api_football_id", providerPlayerIds);
  if (players.error) throw new Error(`Reading players failed: ${players.error.message}`);
  const providerTeamIds = [...new Set(result.stats.map((s) => toProviderTeamId(s.teamId)))];
  const teams = await db.from("teams").select("id, api_football_id").in("api_football_id", providerTeamIds);
  if (teams.error) throw new Error(`Reading teams failed: ${teams.error.message}`);

  // Step 3: the stats. If this fails, steps 1–2 are harmless to repeat.
  const rows = toPlayerMatchStatInserts(
    result.stats,
    match,
    readIdMap(players.data, "player"),
    readIdMap(teams.data, "team"),
    result.source.updatedAt,
  );
  const saved = await db.from("player_match_stats").upsert(rows, { onConflict: "match_id,player_id" });
  if (saved.error) throw new Error(`Saving player match stats failed: ${saved.error.message}`);
  return rows.length;
}
