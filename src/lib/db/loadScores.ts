// Load everything the rating and impact need, then score every player.
// Pass the PUBLISHABLE-key client.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompetitionKey, Season } from "../providers/types.ts";
import { isRecord } from "../providers/apiFootball/guards.ts";
import { impactScores, type Appearance, type PlayerImpact, type TeamMatch } from "../analytics/impact.ts";
import { rateByPosition, type PlayerRating } from "../analytics/rating.ts";
import { loadPlayerSeasons, selectAll, type PlayerSeasonRow } from "./loadPlayers.ts";
import { combineTotals } from "./playerSeasonRows.ts";

export interface PlayerScores {
  /** Keyed by our player id. Missing = not eligible (too few minutes, or no position). */
  ratings: Record<string, PlayerRating>;
  impacts: Record<string, PlayerImpact>;
  /** Season rows, one per player per club. */
  rows: PlayerSeasonRow[];
}

function toNumber(row: Record<string, unknown>, key: string): number {
  const value = row[key];
  if (typeof value !== "number") throw new Error(`Scores: ${key} should be a number`);
  return value;
}

/** Pure: season rows (one per club) → one rating input per player, position from their main club. */
export function ratingInputs(rows: readonly PlayerSeasonRow[]) {
  const byPlayer = new Map<string, PlayerSeasonRow[]>();
  for (const row of rows) byPlayer.set(row.playerId, [...(byPlayer.get(row.playerId) ?? []), row]);
  return [...byPlayer].map(([playerId, clubs]) => {
    const main = [...clubs].sort((a, b) => b.minutes - a.minutes)[0];
    const total = combineTotals(clubs);
    return { playerId, position: main.position, minutes: total.minutes, stats: total.stats };
  });
}

/** Pure: finished matches that have synced player rows → one result per team per match. */
export function teamMatches(data: unknown, syncedMatchIds: ReadonlySet<string>): TeamMatch[] {
  if (!Array.isArray(data)) throw new Error("Scores: expected match rows");
  return data.flatMap((row: unknown) => {
    if (!isRecord(row)) throw new Error("Scores: a match row is not an object");
    const matchId = String(toNumber(row, "id"));
    if (!syncedMatchIds.has(matchId)) return [];
    const home = toNumber(row, "home_goals");
    const away = toNumber(row, "away_goals");
    return [
      { matchId, teamId: String(toNumber(row, "home_team_id")), goalsFor: home, goalsAgainst: away },
      { matchId, teamId: String(toNumber(row, "away_team_id")), goalsFor: away, goalsAgainst: home },
    ];
  });
}

export async function loadPlayerScores(db: SupabaseClient, competition: CompetitionKey, season: Season): Promise<PlayerScores> {
  const [rows, matchData, appearanceData] = await Promise.all([
    loadPlayerSeasons(db, competition, season),
    selectAll("matches", (from, to) =>
      db.from("matches").select("id, home_team_id, away_team_id, home_goals, away_goals").eq("competition", competition).eq("season", season).eq("status", "finished").order("id").range(from, to),
    ),
    selectAll("appearances", (from, to) =>
      db.from("player_match_stats").select("player_id, team_id, match_id, minutes").order("match_id").order("player_id").range(from, to),
    ),
  ]);

  const appearances: Appearance[] = appearanceData.map((row) => {
    if (!isRecord(row)) throw new Error("Scores: an appearance row is not an object");
    return {
      playerId: String(toNumber(row, "player_id")),
      teamId: String(toNumber(row, "team_id")),
      matchId: String(toNumber(row, "match_id")),
      minutes: toNumber(row, "minutes"),
    };
  });
  // Only matches whose player rows are synced count; the rest would look like matches everyone missed.
  const synced = new Set(appearances.map((a) => a.matchId));
  const matches = teamMatches(matchData, synced);
  const inSeason = new Set(matches.map((m) => m.matchId));
  const seasonAppearances = appearances.filter((a) => inSeason.has(a.matchId));

  return {
    ratings: Object.fromEntries(rateByPosition(ratingInputs(rows))),
    impacts: Object.fromEntries(impactScores(seasonAppearances, matches)),
    rows,
  };
}
