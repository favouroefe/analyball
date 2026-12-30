// Save one page of players to Supabase. Server-side only: needs the SECRET key client.
//
// Safe to re-run: players and stats are upserts on their unique keys, so saving the
// same page twice (e.g. after a crash before the page was marked done) updates the
// same rows instead of duplicating them.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, PlayersPage, Season } from "../providers/types.ts";
import { readIdMap } from "./idMap.ts";
import { toPlayerInserts, toPlayerStatInserts } from "./playerRows.ts";
import { toProviderTeamId } from "./standingsRows.ts";

export interface PlayersSaveSummary {
  players: number;
  stats: number;
}

export async function savePlayersPage(
  db: SupabaseClient,
  competition: CompetitionKey,
  season: Season,
  page: PlayersPage,
): Promise<PlayersSaveSummary> {
  if (page.stats.length === 0) return { players: 0, stats: 0 }; // e.g. a page of unused squad players

  // Step 1: our ids for the teams on this page. Teams come from the standings sync.
  const providerTeamIds = [...new Set(page.stats.map((s) => toProviderTeamId(s.teamId)))];
  const teams = await db.from("teams").select("id, api_football_id").in("api_football_id", providerTeamIds);
  if (teams.error) throw new Error(`Reading teams failed: ${teams.error.message}`);
  const teamIds = readIdMap(teams.data, "team");

  // Step 2: players. Insert new ones, update existing ones, and get our ids back.
  const players = await db
    .from("players")
    .upsert(toPlayerInserts(page.players), { onConflict: "api_football_id" })
    .select("id, api_football_id");
  if (players.error) throw new Error(`Saving players failed: ${players.error.message}`);
  const playerIds = readIdMap(players.data, "player");

  // Step 3: their season stats. If this fails, steps 1–2 are harmless to repeat.
  const rows = toPlayerStatInserts(page.stats, competition, season, playerIds, teamIds, page.source.updatedAt);
  const stats = await db
    .from("player_season_stats")
    .upsert(rows, { onConflict: "player_id,competition,season,team_id" });
  if (stats.error) throw new Error(`Saving player stats failed: ${stats.error.message}`);

  return { players: playerIds.size, stats: rows.length };
}
