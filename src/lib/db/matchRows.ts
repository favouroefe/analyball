// Pure conversion from our Match type to database rows (write direction).

import type { CompetitionKey, Match, Season } from "../providers/types.ts";
import { toProviderId, toProviderTeamId } from "./standingsRows.ts";

export interface MatchInsert {
  api_football_id: number;
  competition: CompetitionKey;
  season: Season;
  matchweek: number | null;
  kickoff: string;
  status: Match["status"];
  home_team_id: number;
  away_team_id: number;
  home_goals: number | null;
  away_goals: number | null;
  updated_at: string;
}

/**
 * Build match rows. `teamIds` maps the provider's team id to OUR database id.
 * Teams come from the standings sync, so a missing one means that sync hasn't run.
 */
export function toMatchInserts(
  matches: Match[],
  competition: CompetitionKey,
  season: Season,
  teamIds: ReadonlyMap<number, number>,
  updatedAt: string,
): MatchInsert[] {
  const ourTeamId = (providerId: string) => {
    const id = teamIds.get(toProviderTeamId(providerId));
    if (id === undefined) throw new Error(`Team ${providerId} is not in the database. Run npm run sync:standings first.`);
    return id;
  };

  return matches.map((m) => ({
    api_football_id: toProviderId(m.id, "Match"),
    competition,
    season,
    matchweek: m.matchweek,
    kickoff: m.kickoff,
    status: m.status,
    home_team_id: ourTeamId(m.homeTeamId),
    away_team_id: ourTeamId(m.awayTeamId),
    home_goals: m.homeGoals,
    away_goals: m.awayGoals,
    updated_at: updatedAt,
  }));
}
