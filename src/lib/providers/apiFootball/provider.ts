// API-Football's implementation of FootballDataProvider: it connects our contract
// (src/lib/providers/types.ts) to the HTTP client and the mappers in this folder.

import type { CompetitionKey, FootballDataProvider, MatchesResult, MatchPlayersResult, PlayersPage, Season, StandingsResult } from "../types.ts";
import { sourceLabel } from "../types.ts";
import { ApiFootballError, type ApiFootballClient } from "./client.ts";
import { mapFixtures } from "./fixtures.ts";
import { mapMatchPlayers } from "./matchPlayers.ts";
import { mapPlayers } from "./players.ts";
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

    async getTeamPlayersPage(competition: CompetitionKey, season: Season, teamId: string, page: number): Promise<PlayersPage> {
      const leagueId = LEAGUE_IDS[competition];
      const { data, paging } = await client.get("/players", { team: teamId, league: leagueId, season, page });
      // Without paging we can't know when to stop or where to resume, so refuse to guess.
      if (paging === null) {
        throw new ApiFootballError("invalid-response", `Players: team ${teamId} page ${page} has no paging information`);
      }
      const mapped = mapPlayers(data, leagueId, season);

      return {
        ...mapped,
        page: paging.current,
        totalPages: paging.total,
        source: {
          kind: "live",
          label: sourceLabel(competition, season, "API-Football"),
          updatedAt: now().toISOString(),
        },
      };
    },

    async getMatches(competition: CompetitionKey, season: Season): Promise<MatchesResult> {
      const leagueId = LEAGUE_IDS[competition];
      // One request: a whole league season of fixtures comes back unpaged (380 for the Premier League).
      const { data } = await client.get("/fixtures", { league: leagueId, season });

      return {
        ...mapFixtures(data, leagueId, season),
        source: {
          kind: "live",
          label: sourceLabel(competition, season, "API-Football"),
          updatedAt: now().toISOString(),
        },
      };
    },

    async getMatchPlayers(matchId: string): Promise<MatchPlayersResult> {
      const { data } = await client.get("/fixtures/players", { fixture: matchId });

      return {
        matchId,
        ...mapMatchPlayers(data),
        source: {
          kind: "live",
          label: "API-Football",
          updatedAt: now().toISOString(),
        },
      };
    },
  };
}
