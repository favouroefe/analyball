// The contract between Analyball and any football data provider.
// The app depends on these types only; API-Football is one implementation
// (src/lib/providers/apiFootball/provider.ts). Swapping provider means writing
// another implementation of FootballDataProvider, without touching pages or analytics.

import type { DataSource, StandingsRow, Team } from "@/types/football";

/** Our own competition names. Each provider maps them to its private ids. */
export type CompetitionKey = "premier-league";

/** Season by start year, e.g. 2024 = the 2024/25 season. */
export type Season = number;

/** Standings carry each team's id and name; codes such as "ARS" come from team data later. */
export type StandingsTeam = Pick<Team, "id" | "name">;

export interface StandingsResult {
  teams: StandingsTeam[];
  /** In table order, position 1 first. */
  rows: StandingsRow[];
  /** Where and when this data came from, so the UI can never mislabel it. */
  source: DataSource;
}

export type PlayerPosition = "Goalkeeper" | "Defender" | "Midfielder" | "Attacker";

/** Only what features need (data minimisation): no birthplace, height, weight or photo. */
export interface Player {
  /** The provider's player id, as a string (like team ids). */
  id: string;
  name: string;
  nationality: string | null;
  /** "YYYY-MM-DD", or null if unknown. */
  birthDate: string | null;
}

/**
 * One player's season for one team. A player who moved clubs mid-season has one per club.
 * Stats are null when the provider gave no value: null is NOT the same as 0.
 */
export interface PlayerSeasonStats {
  playerId: string;
  teamId: string;
  position: PlayerPosition | null;
  appearances: number | null;
  starts: number | null;
  /** Always above 0: entries without minutes played are skipped. */
  minutes: number;
  goals: number | null;
  assists: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  passes: number | null;
  keyPasses: number | null;
  tackles: number | null;
  interceptions: number | null;
  blocks: number | null;
  duels: number | null;
  duelsWon: number | null;
  dribbles: number | null;
  dribblesWon: number | null;
  foulsDrawn: number | null;
  foulsCommitted: number | null;
  yellowCards: number | null;
  redCards: number | null;
  penaltiesScored: number | null;
  penaltiesMissed: number | null;
  goalsConceded: number | null;
  saves: number | null;
}

export interface PlayersPage {
  /** Players with at least one kept stats entry. */
  players: Player[];
  stats: PlayerSeasonStats[];
  page: number;
  totalPages: number;
  /** Entries left out: no minutes played, or numbers that contradict each other. */
  skipped: number;
  /** Why inconsistent entries were left out (zero-minute entries are expected, so not listed). */
  warnings: string[];
  source: DataSource;
}

export type MatchStatus = "scheduled" | "live" | "finished" | "postponed" | "cancelled";

/** One match. No result field: win/draw/loss is calculated from the goals. */
export interface Match {
  /** The provider's match id, as a string (like team ids). */
  id: string;
  /** 1–38 in the league; null if the provider's round isn't a numbered matchweek. */
  matchweek: number | null;
  /** ISO 8601 timestamp of the kickoff. */
  kickoff: string;
  status: MatchStatus;
  homeTeamId: string;
  awayTeamId: string;
  /** Null until the match is played. A finished match always has both. */
  homeGoals: number | null;
  awayGoals: number | null;
}

export interface MatchesResult {
  matches: Match[];
  /** Matches left out because their data was unusable (each has a warning). */
  skipped: number;
  warnings: string[];
  source: DataSource;
}

/** Per-match responses only carry a player's id and name; nationality etc. come from the players sync. */
export type MatchPlayer = Pick<Player, "id" | "name">;

/**
 * One player's stats in one match. Only players who played (minutes > 0) are included.
 * Stats are null when the provider gave no value: null is NOT the same as 0.
 */
export interface PlayerMatchStats {
  playerId: string;
  teamId: string;
  position: PlayerPosition | null;
  /** In the starting eleven (false = came on as a substitute). */
  started: boolean;
  minutes: number;
  goals: number | null;
  assists: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  offsides: number | null;
  passes: number | null;
  passesCompleted: number | null;
  keyPasses: number | null;
  tackles: number | null;
  interceptions: number | null;
  blocks: number | null;
  duels: number | null;
  duelsWon: number | null;
  dribbles: number | null;
  dribblesWon: number | null;
  /** Times an opponent dribbled past this player. */
  dribbledPast: number | null;
  foulsDrawn: number | null;
  foulsCommitted: number | null;
  yellowCards: number | null;
  redCards: number | null;
  penaltiesWon: number | null;
  penaltiesCommitted: number | null;
  penaltiesScored: number | null;
  penaltiesMissed: number | null;
  penaltiesSaved: number | null;
  goalsConceded: number | null;
  saves: number | null;
}

export interface MatchPlayersResult {
  /** The provider's match id. */
  matchId: string;
  players: MatchPlayer[];
  stats: PlayerMatchStats[];
  /** Players who didn't play, or whose numbers contradict each other. */
  skipped: number;
  /** Why rows were left out or look odd (unused substitutes are expected, so not listed). */
  warnings: string[];
  source: DataSource;
}

export interface FootballDataProvider {
  /** Short identifier for logs and stored data, e.g. "api-football". */
  readonly id: string;
  /** Rejects with a ProviderError (see ./errors.ts) on any failure. */
  getStandings(competition: CompetitionKey, season: Season): Promise<StandingsResult>;
  /**
   * One page of one team's players with their season stats in this competition.
   * `teamId` is the provider's team id; pages start at 1. Rejects with a ProviderError.
   */
  getTeamPlayersPage(competition: CompetitionKey, season: Season, teamId: string, page: number): Promise<PlayersPage>;
  /** Every match of the season, played or not. Rejects with a ProviderError. */
  getMatches(competition: CompetitionKey, season: Season): Promise<MatchesResult>;
  /** Every player's stats in one match; `matchId` is the provider's id. Rejects with a ProviderError. */
  getMatchPlayers(matchId: string): Promise<MatchPlayersResult>;
}

/** Display names, shared by every provider and by the database reader. */
export const COMPETITION_NAMES: Record<CompetitionKey, string> = {
  "premier-league": "Premier League",
};

/** 2024 → "2024/25" */
export function formatSeason(season: Season): string {
  return `${season}/${String((season + 1) % 100).padStart(2, "0")}`;
}

/** ("premier-league", 2024, "API-Football") → "Premier League 2024/25 · API-Football" */
export function sourceLabel(competition: CompetitionKey, season: Season, origin: string): string {
  return `${COMPETITION_NAMES[competition]} ${formatSeason(season)} · ${origin}`;
}
