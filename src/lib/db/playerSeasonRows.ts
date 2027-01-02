// Pure parsing of player data read from Supabase (read direction). No network here,
// so every rule is unit-tested.

import { isRecord } from "../providers/apiFootball/guards.ts";
import type { PlayerPosition } from "../providers/types.ts";

/** Totals in player_season_totals: our camelCase name → the view's column. */
export const STAT_COLUMNS = {
  goals: "goals",
  assists: "assists",
  shots: "shots",
  shotsOnTarget: "shots_on_target",
  passes: "passes",
  passesCompleted: "passes_completed",
  keyPasses: "key_passes",
  tackles: "tackles",
  interceptions: "interceptions",
  blocks: "blocks",
  duels: "duels",
  duelsWon: "duels_won",
  dribbles: "dribbles",
  dribblesWon: "dribbles_won",
  dribbledPast: "dribbled_past",
  foulsDrawn: "fouls_drawn",
  foulsCommitted: "fouls_committed",
  yellowCards: "yellow_cards",
  redCards: "red_cards",
  penaltiesWon: "penalties_won",
  penaltiesCommitted: "penalties_committed",
  penaltiesScored: "penalties_scored",
  penaltiesMissed: "penalties_missed",
  penaltiesSaved: "penalties_saved",
  goalsConceded: "goals_conceded",
  saves: "saves",
} as const;

export type StatKey = keyof typeof STAT_COLUMNS;
/** Null = the provider never gave a value for this stat in any of the player's matches. */
export type SeasonStats = Record<StatKey, number | null>;

/** One player's season at one club, summed from their matches. */
export interface PlayerSeasonTotals {
  /** Our database ids, as strings (URLs use them). */
  playerId: string;
  teamId: string;
  position: PlayerPosition | null;
  matches: number;
  starts: number;
  minutes: number;
  stats: SeasonStats;
  /** ISO timestamp of the latest match included. */
  lastMatchAt: string;
}

export const TOTALS_SELECT = ["player_id", "team_id", "position", "matches", "starts", "minutes", "last_match_at", ...Object.values(STAT_COLUMNS)].join(", ");

/**
 * Goals and assists: the provider sends null (not 0) for a player who played but didn't score
 * or assist. Verified 2026-12-31: players' goals add up to every synced match's score (own goals
 * aside), so no goals are missing and null here means none. Other stats keep null = unknown.
 */
const ZERO_WHEN_NULL: ReadonlySet<string> = new Set(["goals", "assists"]);

const POSITIONS: readonly string[] = ["Goalkeeper", "Defender", "Midfielder", "Attacker"];

function count(row: Record<string, unknown>, key: string): number {
  const value = row[key];
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`Season totals: ${key} should be a whole number ≥ 0`);
  return value as number;
}

function countOrNull(row: Record<string, unknown>, key: string): number | null {
  return row[key] === null || row[key] === undefined ? null : count(row, key);
}

export function fromTotalsSelect(data: unknown): PlayerSeasonTotals[] {
  if (!Array.isArray(data)) throw new Error("Season totals: expected rows");
  return data.map((row: unknown) => {
    if (!isRecord(row)) throw new Error("Season totals: a row is not an object");
    if (typeof row.last_match_at !== "string") throw new Error("Season totals: last_match_at missing");
    const position = typeof row.position === "string" && POSITIONS.includes(row.position) ? (row.position as PlayerPosition) : null;
    const stats = Object.fromEntries(
      Object.entries(STAT_COLUMNS).map(([key, column]) => [key, ZERO_WHEN_NULL.has(key) ? (countOrNull(row, column) ?? 0) : countOrNull(row, column)]),
    ) as SeasonStats;
    return {
      playerId: String(count(row, "player_id")),
      teamId: String(count(row, "team_id")),
      position,
      matches: count(row, "matches"),
      starts: count(row, "starts"),
      minutes: count(row, "minutes"),
      stats,
      lastMatchAt: row.last_match_at,
    };
  });
}

export interface PlayerInfo {
  id: string;
  name: string;
  nationality: string | null;
  birthDate: string | null;
}

export function fromPlayersSelect(data: unknown): PlayerInfo[] {
  if (!Array.isArray(data)) throw new Error("Players: expected rows");
  return data.map((row: unknown) => {
    if (!isRecord(row) || !Number.isInteger(row.id) || typeof row.name !== "string") {
      throw new Error("Players: a row has no id/name");
    }
    return {
      id: String(row.id),
      name: row.name,
      nationality: typeof row.nationality === "string" ? row.nationality : null,
      birthDate: typeof row.birth_date === "string" ? row.birth_date : null,
    };
  });
}

/** One match in a player's match log, from that player's team's point of view. */
export interface PlayerMatchLine {
  matchId: string;
  kickoff: string;
  matchweek: number | null;
  teamId: string;
  opponentId: string;
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  started: boolean;
  minutes: number;
  goals: number;
  assists: number;
}

/** Rows from player_match_stats with matches(...) embedded. Newest first. */
export function fromMatchLogSelect(data: unknown): PlayerMatchLine[] {
  if (!Array.isArray(data)) throw new Error("Match log: expected rows");
  const lines = data.map((row: unknown): PlayerMatchLine => {
    const match = isRecord(row) ? row.matches : undefined;
    if (!isRecord(row) || !isRecord(match) || typeof match.kickoff !== "string") {
      throw new Error("Match log: a row has no match");
    }
    const teamId = count(row, "team_id");
    const homeId = count(match, "home_team_id");
    const home = teamId === homeId;
    const homeGoals = count(match, "home_goals");
    const awayGoals = count(match, "away_goals");
    return {
      matchId: String(count(match, "id")),
      kickoff: match.kickoff,
      matchweek: countOrNull(match, "matchweek"),
      teamId: String(teamId),
      opponentId: String(home ? count(match, "away_team_id") : homeId),
      home,
      goalsFor: home ? homeGoals : awayGoals,
      goalsAgainst: home ? awayGoals : homeGoals,
      started: row.started === true,
      minutes: count(row, "minutes"),
      goals: countOrNull(row, "goals") ?? 0, // see ZERO_WHEN_NULL
      assists: countOrNull(row, "assists") ?? 0,
    };
  });
  return lines.sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff));
}

/** A player's whole season across clubs (a January move gives two rows). Null + null stays null. */
export function combineTotals(rows: PlayerSeasonTotals[]): Pick<PlayerSeasonTotals, "matches" | "starts" | "minutes" | "stats"> {
  const add = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : a + b);
  const stats = Object.fromEntries(
    (Object.keys(STAT_COLUMNS) as StatKey[]).map((key) => [key, rows.reduce<number | null>((sum, r) => add(sum, r.stats[key]), null)]),
  ) as SeasonStats;
  return {
    matches: rows.reduce((n, r) => n + r.matches, 0),
    starts: rows.reduce((n, r) => n + r.starts, 0),
    minutes: rows.reduce((n, r) => n + r.minutes, 0),
    stats,
  };
}

/**
 * The provider's listed position per player (from player_season_stats), id → position.
 * Rows without a valid position are skipped.
 */
export function fromListedPositionsSelect(data: unknown): Map<string, PlayerPosition> {
  if (!Array.isArray(data)) throw new Error("Listed positions: expected a list of rows");
  const positions = new Map<string, PlayerPosition>();
  for (const row of data) {
    if (!isRecord(row) || typeof row.player_id !== "number") throw new Error("Listed positions: a row has no player_id");
    if (typeof row.position === "string" && POSITIONS.includes(row.position) && !positions.has(String(row.player_id))) {
      positions.set(String(row.player_id), row.position as PlayerPosition);
    }
  }
  return positions;
}

/**
 * Prefer the provider's listed position over the most common per-match one. Per-match data
 * files some wide forwards as midfielders (depends on the formation), e.g. Salah; the listed
 * position matched in 448 of 484 cases checked and was the better call in the others (2026-12-31).
 * Players with no listed position keep the per-match one.
 */
export function withListedPositions<T extends { playerId: string; position: PlayerPosition | null }>(
  rows: readonly T[],
  listed: ReadonlyMap<string, PlayerPosition>,
): T[] {
  return rows.map((row) => ({ ...row, position: listed.get(row.playerId) ?? row.position }));
}
