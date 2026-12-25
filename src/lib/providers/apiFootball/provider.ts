// API-Football's implementation of FootballDataProvider: it connects our contract
// (src/lib/providers/types.ts) to the HTTP client and the mappers in this folder.

import type { CompetitionKey, FootballDataProvider, Season, StandingsResult } from "../types.ts";
import { formatSeason } from "../types.ts";
import type { ApiFootballClient } from "./client.ts";
import { mapStandings } from "./standings.ts";

/**
 * Our competition names → API-Football's league ids and display names.
 * Typed as Record<CompetitionKey, ...>, so adding a competition to CompetitionKey
 * is a type error here until its API-Football id is filled in.
 */
const COMPETITIONS: Record<CompetitionKey, { leagueId: number; name: string }> = {
  "premier-league": { leagueId: 39, name: "Premier League" },
};

export function createApiFootballProvider(
  client: ApiFootballClient,
  now: () => Date = () => new Date(),
): FootballDataProvider {
  return {
    id: "api-football",

    async getStandings(competition: CompetitionKey, season: Season): Promise<StandingsResult> {
      const { leagueId, name } = COMPETITIONS[competition];
      const { data } = await client.get("/standings", { league: leagueId, season });
      const { teams, rows } = mapStandings(data);

      return {
        teams,
        rows,
        source: {
          kind: "live",
          label: `${name} ${formatSeason(season)} · API-Football`,
          updatedAt: now().toISOString(),
        },
      };
    },
  };
}
