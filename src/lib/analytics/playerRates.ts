// Rates derived from a player's season totals. Pure functions: no data fetching, no UI.
// Every rate returns null when it can't be calculated (stat unknown, or nothing to divide by),
// so the UI shows "–" instead of a misleading 0.

import { per90 } from "./per90.ts";

/** total → per 90 minutes, or null if the total is unknown or there are no minutes. */
export function per90OrNull(total: number | null, minutes: number): number | null {
  return total === null ? null : per90(total, minutes);
}

/** part ÷ whole as a fraction (0–1), or null if either is unknown or the whole is 0. */
export function ratio(part: number | null, whole: number | null): number | null {
  if (part === null || whole === null || whole === 0) return null;
  return part / whole;
}

export interface RateInput {
  minutes: number;
  stats: {
    goals: number | null;
    assists: number | null;
    shots: number | null;
    shotsOnTarget: number | null;
    passes: number | null;
    passesCompleted: number | null;
    keyPasses: number | null;
    tackles: number | null;
    interceptions: number | null;
    duels: number | null;
    duelsWon: number | null;
    dribbles: number | null;
    dribblesWon: number | null;
  };
}

export interface PlayerRates {
  goalsPer90: number | null;
  assistsPer90: number | null;
  shotsPer90: number | null;
  keyPassesPer90: number | null;
  tacklesPer90: number | null;
  interceptionsPer90: number | null;
  /** Fractions 0–1. */
  shotAccuracy: number | null;
  passAccuracy: number | null;
  duelWinRate: number | null;
  dribbleSuccess: number | null;
}

export function playerRates({ minutes, stats: s }: RateInput): PlayerRates {
  return {
    goalsPer90: per90OrNull(s.goals, minutes),
    assistsPer90: per90OrNull(s.assists, minutes),
    shotsPer90: per90OrNull(s.shots, minutes),
    keyPassesPer90: per90OrNull(s.keyPasses, minutes),
    tacklesPer90: per90OrNull(s.tackles, minutes),
    interceptionsPer90: per90OrNull(s.interceptions, minutes),
    shotAccuracy: ratio(s.shotsOnTarget, s.shots),
    passAccuracy: ratio(s.passesCompleted, s.passes),
    duelWinRate: ratio(s.duelsWon, s.duels),
    dribbleSuccess: ratio(s.dribblesWon, s.dribbles),
  };
}
