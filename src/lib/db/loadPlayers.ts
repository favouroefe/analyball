// Read player data from Supabase for pages. Pass the PUBLISHABLE-key client.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season } from "../providers/types.ts";
import { isRecord } from "../providers/apiFootball/guards.ts";
import {
  fromListedPositionsSelect,
  fromMatchLogSelect,
  fromPlayersSelect,
  fromTotalsSelect,
  TOTALS_SELECT,
  withListedPositions,
  type PlayerInfo,
  type PlayerMatchLine,
  type PlayerSeasonTotals,
} from "./playerSeasonRows.ts";

/** A season row ready for display: totals plus who and which club. */
export interface PlayerSeasonRow extends PlayerSeasonTotals {
  player: PlayerInfo;
  teamName: string;
}

export interface PlayerProfile {
  player: PlayerInfo;
  /** One per club this season, most minutes first. */
  seasons: PlayerSeasonRow[];
  matches: PlayerMatchLine[];
  teamNames: ReadonlyMap<string, string>;
}

type Page = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;

/** Supabase returns at most 1,000 rows per request, so read in pages until a short one. */
export async function selectAll(what: string, page: (from: number, to: number) => Page): Promise<unknown[]> {
  const size = 1000;
  const rows: unknown[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(`Reading ${what} failed: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < size) return rows;
  }
}

export async function loadTeamNames(db: SupabaseClient): Promise<Map<string, string>> {
  const { data, error } = await db.from("teams").select("id, name");
  if (error) throw new Error(`Reading teams failed: ${error.message}`);
  const names = new Map<string, string>();
  for (const row of data ?? []) {
    if (isRecord(row) && typeof row.id === "number" && typeof row.name === "string") names.set(String(row.id), row.name);
  }
  return names;
}

function withNames(totals: PlayerSeasonTotals[], players: ReadonlyMap<string, PlayerInfo>, teams: ReadonlyMap<string, string>): PlayerSeasonRow[] {
  return totals.flatMap((t) => {
    const player = players.get(t.playerId);
    return player ? [{ ...t, player, teamName: teams.get(t.teamId) ?? "Unknown club" }] : [];
  });
}

/** Every player's season totals in this competition and season. */
export async function loadPlayerSeasons(db: SupabaseClient, competition: CompetitionKey, season: Season): Promise<PlayerSeasonRow[]> {
  const [totalsData, playersData, teams, listedData] = await Promise.all([
    selectAll("season totals", (from, to) =>
      db.from("player_season_totals").select(TOTALS_SELECT).eq("competition", competition).eq("season", season).order("player_id").order("team_id").range(from, to),
    ),
    selectAll("players", (from, to) => db.from("players").select("id, name, nationality, birth_date").order("id").range(from, to)),
    loadTeamNames(db),
    selectAll("listed positions", (from, to) =>
      db.from("player_season_stats").select("player_id, position").eq("competition", competition).eq("season", season).order("player_id").order("team_id").range(from, to),
    ),
  ]);
  const players = new Map(fromPlayersSelect(playersData).map((p) => [p.id, p]));
  const totals = withListedPositions(fromTotalsSelect(totalsData), fromListedPositionsSelect(listedData));
  return withNames(totals, players, teams);
}

/** One player's profile, or null if there's no such player. */
export async function loadPlayerProfile(
  db: SupabaseClient,
  playerId: string,
  competition: CompetitionKey,
  season: Season,
): Promise<PlayerProfile | null> {
  const [playerResult, totalsResult, logResult, teamNames, listedResult] = await Promise.all([
    db.from("players").select("id, name, nationality, birth_date").eq("id", playerId).maybeSingle(),
    db.from("player_season_totals").select(TOTALS_SELECT).eq("player_id", playerId).eq("competition", competition).eq("season", season),
    db
      .from("player_match_stats")
      .select("team_id, started, minutes, goals, assists, matches!inner(id, kickoff, matchweek, home_team_id, away_team_id, home_goals, away_goals, competition, season)")
      .eq("player_id", playerId)
      .eq("matches.competition", competition)
      .eq("matches.season", season),
    loadTeamNames(db),
    db.from("player_season_stats").select("player_id, position").eq("player_id", playerId).eq("competition", competition).eq("season", season),
  ]);
  for (const r of [playerResult, totalsResult, logResult, listedResult]) if (r.error) throw new Error(`Reading the player failed: ${r.error.message}`);
  if (playerResult.data === null) return null;

  const [player] = fromPlayersSelect([playerResult.data]);
  const totals = withListedPositions(fromTotalsSelect(totalsResult.data), fromListedPositionsSelect(listedResult.data));
  const seasons = withNames(totals, new Map([[player.id, player]]), teamNames).sort((a, b) => b.minutes - a.minutes);
  return { player, seasons, matches: fromMatchLogSelect(logResult.data), teamNames };
}
