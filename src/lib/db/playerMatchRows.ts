// Pure conversion from one match's player stats to database rows (write direction).

import type { PlayerMatchStats } from "../providers/types.ts";
import type { SyncMatch } from "./loadSyncMatches.ts";
import { toProviderId } from "./standingsRows.ts";

export interface PlayerMatchStatInsert {
  match_id: number;
  player_id: number;
  team_id: number;
  position: PlayerMatchStats["position"];
  started: boolean;
  minutes: number;
  goals: number | null;
  assists: number | null;
  shots: number | null;
  shots_on_target: number | null;
  offsides: number | null;
  passes: number | null;
  passes_completed: number | null;
  key_passes: number | null;
  tackles: number | null;
  interceptions: number | null;
  blocks: number | null;
  duels: number | null;
  duels_won: number | null;
  dribbles: number | null;
  dribbles_won: number | null;
  dribbled_past: number | null;
  fouls_drawn: number | null;
  fouls_committed: number | null;
  yellow_cards: number | null;
  red_cards: number | null;
  penalties_won: number | null;
  penalties_committed: number | null;
  penalties_scored: number | null;
  penalties_missed: number | null;
  penalties_saved: number | null;
  goals_conceded: number | null;
  saves: number | null;
  updated_at: string;
}

/**
 * Build rows for one match. `playerIds` and `teamIds` map the provider's ids to OUR ids.
 * Every row's team must be one of the match's two teams: anything else means the
 * provider's data is wrong for this match, so the whole match is refused.
 */
export function toPlayerMatchStatInserts(
  stats: PlayerMatchStats[],
  match: SyncMatch,
  playerIds: ReadonlyMap<number, number>,
  teamIds: ReadonlyMap<number, number>,
  updatedAt: string,
): PlayerMatchStatInsert[] {
  return stats.map((s) => {
    const playerId = playerIds.get(toProviderId(s.playerId, "Player"));
    if (playerId === undefined) throw new Error(`Player ${s.playerId} is not in the database.`);
    const teamId = teamIds.get(toProviderId(s.teamId, "Team"));
    if (teamId === undefined || (teamId !== match.homeTeamId && teamId !== match.awayTeamId)) {
      throw new Error(`Match ${match.providerId}: player ${s.playerId} is listed for team ${s.teamId}, which isn't playing`);
    }

    return {
      match_id: match.id,
      player_id: playerId,
      team_id: teamId,
      position: s.position,
      started: s.started,
      minutes: s.minutes,
      goals: s.goals,
      assists: s.assists,
      shots: s.shots,
      shots_on_target: s.shotsOnTarget,
      offsides: s.offsides,
      passes: s.passes,
      passes_completed: s.passesCompleted,
      key_passes: s.keyPasses,
      tackles: s.tackles,
      interceptions: s.interceptions,
      blocks: s.blocks,
      duels: s.duels,
      duels_won: s.duelsWon,
      dribbles: s.dribbles,
      dribbles_won: s.dribblesWon,
      dribbled_past: s.dribbledPast,
      fouls_drawn: s.foulsDrawn,
      fouls_committed: s.foulsCommitted,
      yellow_cards: s.yellowCards,
      red_cards: s.redCards,
      penalties_won: s.penaltiesWon,
      penalties_committed: s.penaltiesCommitted,
      penalties_scored: s.penaltiesScored,
      penalties_missed: s.penaltiesMissed,
      penalties_saved: s.penaltiesSaved,
      goals_conceded: s.goalsConceded,
      saves: s.saves,
      updated_at: updatedAt,
    };
  });
}
