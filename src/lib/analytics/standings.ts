import type { Player, StandingsRow, TeamRecord } from "@/types/football";
import { per90 } from "@/lib/analytics/per90";

export const POINTS_FOR_WIN = 3;
export const POINTS_FOR_DRAW = 1;

/**
 * Turn raw team records into a sorted league table.
 *
 * Tie-breakers, in order: points, goal difference, goals scored, then name
 * (alphabetical, via teamId) so the order is always stable and predictable.
 */
export function buildStandings(records: TeamRecord[]): StandingsRow[] {
  const rows = records.map((record) => ({
    ...record,
    played: record.won + record.drawn + record.lost,
    goalDifference: record.goalsFor - record.goalsAgainst,
    points: record.won * POINTS_FOR_WIN + record.drawn * POINTS_FOR_DRAW,
  }));

  // sort() compares two rows: a negative result puts `a` first.
  // Copying first ([...rows]) keeps the function pure: the input isn't modified.
  const sorted = [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.goalDifference - a.goalDifference ||
      b.goalsFor - a.goalsFor ||
      a.teamId.localeCompare(b.teamId),
  );

  return sorted.map((row, index) => ({ ...row, position: index + 1 }));
}

export interface LeagueSummary {
  matchesPlayed: number;
  totalGoals: number;
  goalsPerMatch: number | null;
  drawRate: number | null;
}

/** League-wide totals. Every match involves two teams, so team totals count each match twice. */
export function summariseLeague(records: TeamRecord[]): LeagueSummary {
  const teamGames = records.reduce((sum, r) => sum + r.won + r.drawn + r.lost, 0);
  const teamDraws = records.reduce((sum, r) => sum + r.drawn, 0);
  const totalGoals = records.reduce((sum, r) => sum + r.goalsFor, 0);

  const matchesPlayed = teamGames / 2;
  const drawnMatches = teamDraws / 2;

  return {
    matchesPlayed,
    totalGoals,
    goalsPerMatch: matchesPlayed > 0 ? totalGoals / matchesPlayed : null,
    drawRate: matchesPlayed > 0 ? drawnMatches / matchesPlayed : null,
  };
}

export interface ScorerRate {
  player: Player;
  goalsPer90: number;
}

/**
 * Rank players by goals per 90, ignoring anyone under `minMinutes`.
 *
 * Why the threshold: small samples produce extreme rates. 3 goals in 210
 * minutes is 1.29 per 90, but that says more about luck than ability.
 */
export function rankScorersPer90(players: Player[], minMinutes: number): ScorerRate[] {
  const ranked: ScorerRate[] = [];
  for (const player of players) {
    if (player.minutesPlayed < minMinutes) continue;
    const rate = per90(player.goals, player.minutesPlayed);
    if (rate !== null) ranked.push({ player, goalsPer90: rate });
  }
  return ranked.sort((a, b) => b.goalsPer90 - a.goalsPer90);
}
