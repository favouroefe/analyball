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

export interface FootballDataProvider {
  /** Short identifier for logs and stored data, e.g. "api-football". */
  readonly id: string;
  /** Rejects with a ProviderError (see ./errors.ts) on any failure. */
  getStandings(competition: CompetitionKey, season: Season): Promise<StandingsResult>;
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
