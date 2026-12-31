// Team form: what a team's results say, worked out from the matches table.
// Pure functions: matches in, numbers out. Only finished matches count.

import type { MatchOutcome } from "../../types/football.ts";
import type { MatchStatus } from "../providers/types.ts";

export interface SeasonMatch {
  id: string;
  matchweek: number | null;
  kickoff: string;
  status: MatchStatus;
  homeTeamId: string;
  awayTeamId: string;
  homeGoals: number | null;
  awayGoals: number | null;
}

/** One finished match from one team's point of view. */
export interface TeamResult {
  matchId: string;
  kickoff: string;
  matchweek: number | null;
  opponentId: string;
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  outcome: MatchOutcome;
  points: number;
}

export interface FormSummary {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  /** null when no matches. */
  pointsPerMatch: number | null;
}

const POINTS: Record<MatchOutcome, number> = { W: 3, D: 1, L: 0 };

function outcomeOf(goalsFor: number, goalsAgainst: number): MatchOutcome {
  return goalsFor > goalsAgainst ? "W" : goalsFor === goalsAgainst ? "D" : "L";
}

/** A team's finished matches, oldest first. */
export function teamResults(matches: readonly SeasonMatch[], teamId: string): TeamResult[] {
  const results: TeamResult[] = [];
  for (const m of matches) {
    if (m.status !== "finished" || m.homeGoals === null || m.awayGoals === null) continue;
    const home = m.homeTeamId === teamId;
    if (!home && m.awayTeamId !== teamId) continue;
    const goalsFor = home ? m.homeGoals : m.awayGoals;
    const goalsAgainst = home ? m.awayGoals : m.homeGoals;
    const outcome = outcomeOf(goalsFor, goalsAgainst);
    results.push({
      matchId: m.id,
      kickoff: m.kickoff,
      matchweek: m.matchweek,
      opponentId: home ? m.awayTeamId : m.homeTeamId,
      home,
      goalsFor,
      goalsAgainst,
      outcome,
      points: POINTS[outcome],
    });
  }
  return results.sort((a, b) => a.kickoff.localeCompare(b.kickoff) || a.matchId.localeCompare(b.matchId));
}

export function summarise(results: readonly TeamResult[]): FormSummary {
  const count = (o: MatchOutcome) => results.filter((r) => r.outcome === o).length;
  const points = results.reduce((sum, r) => sum + r.points, 0);
  return {
    played: results.length,
    won: count("W"),
    drawn: count("D"),
    lost: count("L"),
    goalsFor: results.reduce((sum, r) => sum + r.goalsFor, 0),
    goalsAgainst: results.reduce((sum, r) => sum + r.goalsAgainst, 0),
    points,
    pointsPerMatch: results.length > 0 ? points / results.length : null,
  };
}

/**
 * Points per match over the last `window` matches, after each match.
 * Early on (fewer than `window` matches) it averages what there is.
 * Smooths out single results so a run of form shows up as a trend.
 */
export function rollingPointsPerMatch(results: readonly TeamResult[], window: number): number[] {
  return results.map((_, i) => {
    const slice = results.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((sum, r) => sum + r.points, 0) / slice.length;
  });
}

export interface FormRow {
  teamId: string;
  season: FormSummary;
  recent: FormSummary;
  /** Last results, oldest first (for FormGuide). */
  form: MatchOutcome[];
}

/**
 * Every team's season and recent form, ranked by recent form:
 * points in the last `recentCount` matches, then goal difference in them, then season points.
 */
export function formTable(matches: readonly SeasonMatch[], teamIds: readonly string[], recentCount: number): FormRow[] {
  const rows = teamIds.map((teamId) => {
    const results = teamResults(matches, teamId);
    const recent = results.slice(-recentCount);
    return { teamId, season: summarise(results), recent: summarise(recent), form: recent.map((r) => r.outcome) };
  });
  const gd = (s: FormSummary) => s.goalsFor - s.goalsAgainst;
  return rows.sort(
    (a, b) =>
      b.recent.points - a.recent.points ||
      gd(b.recent) - gd(a.recent) ||
      b.season.points - a.season.points ||
      a.teamId.localeCompare(b.teamId),
  );
}
