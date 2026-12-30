// Pure conversion from our player types to database rows (write direction).
// No network or database here, so every rule is easy to unit-test.

import type { CompetitionKey, Player, PlayerSeasonStats, Season } from "../providers/types.ts";
import { toProviderId } from "./standingsRows.ts";

export interface PlayerInsert {
  api_football_id: number;
  name: string;
  nationality: string | null;
  birth_date: string | null;
}

export interface PlayerStatInsert {
  player_id: number;
  competition: CompetitionKey;
  season: Season;
  team_id: number;
  position: PlayerSeasonStats["position"];
  appearances: number | null;
  starts: number | null;
  minutes: number;
  goals: number | null;
  assists: number | null;
  shots: number | null;
  shots_on_target: number | null;
  passes: number | null;
  key_passes: number | null;
  tackles: number | null;
  interceptions: number | null;
  blocks: number | null;
  duels: number | null;
  duels_won: number | null;
  dribbles: number | null;
  dribbles_won: number | null;
  fouls_drawn: number | null;
  fouls_committed: number | null;
  yellow_cards: number | null;
  red_cards: number | null;
  penalties_scored: number | null;
  penalties_missed: number | null;
  goals_conceded: number | null;
  saves: number | null;
  updated_at: string;
}

export function toPlayerInserts(players: Player[]): PlayerInsert[] {
  return players.map((player) => ({
    api_football_id: toProviderId(player.id, "Player"),
    name: player.name,
    nationality: player.nationality,
    birth_date: player.birthDate,
  }));
}

/** Look up our database id for a provider id, or fail with a message that says what to do. */
function ourId(ids: ReadonlyMap<number, number>, providerId: string, kind: "Player" | "Team"): number {
  const id = ids.get(toProviderId(providerId, kind));
  if (id === undefined) {
    const hint = kind === "Team" ? " Run npm run sync:standings first." : "";
    throw new Error(`${kind} ${providerId} is not in the database.${hint}`);
  }
  return id;
}

/**
 * Build stats rows. `playerIds` and `teamIds` map the provider's ids to OUR database ids,
 * which only exist once players and teams have been saved.
 */
export function toPlayerStatInserts(
  stats: PlayerSeasonStats[],
  competition: CompetitionKey,
  season: Season,
  playerIds: ReadonlyMap<number, number>,
  teamIds: ReadonlyMap<number, number>,
  updatedAt: string,
): PlayerStatInsert[] {
  return stats.map((s) => ({
    player_id: ourId(playerIds, s.playerId, "Player"),
    competition,
    season,
    team_id: ourId(teamIds, s.teamId, "Team"),
    position: s.position,
    appearances: s.appearances,
    starts: s.starts,
    minutes: s.minutes,
    goals: s.goals,
    assists: s.assists,
    shots: s.shots,
    shots_on_target: s.shotsOnTarget,
    passes: s.passes,
    key_passes: s.keyPasses,
    tackles: s.tackles,
    interceptions: s.interceptions,
    blocks: s.blocks,
    duels: s.duels,
    duels_won: s.duelsWon,
    dribbles: s.dribbles,
    dribbles_won: s.dribblesWon,
    fouls_drawn: s.foulsDrawn,
    fouls_committed: s.foulsCommitted,
    yellow_cards: s.yellowCards,
    red_cards: s.redCards,
    penalties_scored: s.penaltiesScored,
    penalties_missed: s.penaltiesMissed,
    goals_conceded: s.goalsConceded,
    saves: s.saves,
    updated_at: updatedAt,
  }));
}
