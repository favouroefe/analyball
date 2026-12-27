// API-Football's implementation of FootballDataProvider: it connects our contract
// (src/lib/providers/types.ts) to the HTTP client and the mappers in this folder.

import type { CompetitionKey, FootballDataProvider, Season, StandingsResult } from "../types.ts";
import { sourceLabel } from "../types.ts";
import type { ApiFootballClient } from "./client.ts";
import { mapStandings } from "./standings.ts";

/**
 * Our competition names → API-Football's league ids.
 * Typed as Record<CompetitionKey, number>, so adding a competition to CompetitionKey
 * is a type error here until its API-Football id is filled in.
 */
const LEAGUE_IDS: Record<CompetitionKey, number> = {
  "premier-league": 39,
};

export function createApiFootballProvider(
  client: ApiFootballClient,
  now: () => Date = () => new Date(),
): FootballDataProvider {
  return {
    id: "api-football",

    async getStandings(competition: CompetitionKey, season: Season): Promise<StandingsResult> {
      const { data } = await client.get("/standings", { league: LEAGUE_IDS[competition], season });
      const { teams, rows } = mapStandings(data);

      return {
        teams,
        rows,
        source: {
          kind: "live",
          label: sourceLabel(competition, season, "API-Football"),
          updatedAt: now().toISOString(),
        },
      };
    },
  };
}
