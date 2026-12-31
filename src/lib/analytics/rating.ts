// Analyball's two player scores, both 0–100 and both explainable.
//
// RATING: how well a player does their position's job.
//   1. Peers = same position, at least MIN_MINUTES minutes.
//   2. Each metric (goals per 90, pass accuracy, ...) → percentile among peers:
//      "better than X% of midfielders".
//   3. Category score = average of its metric percentiles (missing metrics are skipped).
//   4. Raw rating = position-weighted average of category scores (weights re-scaled
//      over the categories that have data).
//   5. Small samples are pulled towards 50: (minutes × raw + PRIOR × 50) ÷ (minutes + PRIOR).
//
// IMPACT: how the team does with the player on the pitch, regardless of position. See impact.ts.

import type { PlayerPosition } from "../providers/types.ts";
import { per90OrNull } from "./playerRates.ts";

export const MIN_MINUTES = 450;
/** Minutes of "average" evidence every score starts with (shrinkage towards 50). */
export const PRIOR_MINUTES = 900;

export interface RatingStats {
  goals: number | null;
  assists: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  passes: number | null;
  passesCompleted: number | null;
  keyPasses: number | null;
  tackles: number | null;
  interceptions: number | null;
  blocks: number | null;
  duels: number | null;
  duelsWon: number | null;
  dribbles: number | null;
  dribblesWon: number | null;
  saves: number | null;
  goalsConceded: number | null;
}

export interface RatingInput {
  playerId: string;
  position: PlayerPosition | null;
  minutes: number;
  stats: RatingStats;
}

export type CategoryKey = "scoring" | "creating" | "passing" | "defending" | "goalkeeping";
export type MetricKey =
  | "goalsPer90"
  | "shotsPer90"
  | "shotAccuracy"
  | "assistsPer90"
  | "keyPassesPer90"
  | "dribbleSuccess"
  | "passAccuracy"
  | "passesPer90"
  | "defensiveActionsPer90"
  | "duelWinRate"
  | "blocksPer90"
  | "savesPer90"
  | "savePercentage"
  | "concededPer90";

/** A share only counts with enough attempts: 1 dribble out of 1 is not "100% dribbling". */
function shareWithMinimum(part: number | null, whole: number | null, minimum: number): number | null {
  if (part === null || whole === null || whole < minimum) return null;
  return part / whole;
}

function sumOrNull(a: number | null, b: number | null): number | null {
  return a === null && b === null ? null : (a ?? 0) + (b ?? 0);
}

interface MetricDefinition {
  label: string;
  category: CategoryKey;
  /** false for things where less is better (goals conceded). */
  higherIsBetter: boolean;
  value: (input: RatingInput) => number | null;
}

export const METRICS: Record<MetricKey, MetricDefinition> = {
  goalsPer90: { label: "Goals / 90", category: "scoring", higherIsBetter: true, value: (p) => per90OrNull(p.stats.goals, p.minutes) },
  shotsPer90: { label: "Shots / 90", category: "scoring", higherIsBetter: true, value: (p) => per90OrNull(p.stats.shots, p.minutes) },
  shotAccuracy: { label: "Shots on target", category: "scoring", higherIsBetter: true, value: (p) => shareWithMinimum(p.stats.shotsOnTarget, p.stats.shots, 10) },
  assistsPer90: { label: "Assists / 90", category: "creating", higherIsBetter: true, value: (p) => per90OrNull(p.stats.assists, p.minutes) },
  keyPassesPer90: { label: "Key passes / 90", category: "creating", higherIsBetter: true, value: (p) => per90OrNull(p.stats.keyPasses, p.minutes) },
  dribbleSuccess: { label: "Dribbles completed", category: "creating", higherIsBetter: true, value: (p) => shareWithMinimum(p.stats.dribblesWon, p.stats.dribbles, 10) },
  passAccuracy: { label: "Pass accuracy", category: "passing", higherIsBetter: true, value: (p) => shareWithMinimum(p.stats.passesCompleted, p.stats.passes, 100) },
  passesPer90: { label: "Passes / 90", category: "passing", higherIsBetter: true, value: (p) => per90OrNull(p.stats.passes, p.minutes) },
  defensiveActionsPer90: {
    label: "Tackles + interceptions / 90",
    category: "defending",
    higherIsBetter: true,
    value: (p) => per90OrNull(sumOrNull(p.stats.tackles, p.stats.interceptions), p.minutes),
  },
  duelWinRate: { label: "Duels won", category: "defending", higherIsBetter: true, value: (p) => shareWithMinimum(p.stats.duelsWon, p.stats.duels, 20) },
  blocksPer90: { label: "Blocks / 90", category: "defending", higherIsBetter: true, value: (p) => per90OrNull(p.stats.blocks, p.minutes) },
  savesPer90: { label: "Saves / 90", category: "goalkeeping", higherIsBetter: true, value: (p) => per90OrNull(p.stats.saves, p.minutes) },
  savePercentage: {
    label: "Save percentage",
    category: "goalkeeping",
    higherIsBetter: true,
    // Shots on target faced ≈ saves + goals conceded.
    value: (p) => shareWithMinimum(p.stats.saves, sumOrNull(p.stats.saves, p.stats.goalsConceded), 10),
  },
  concededPer90: { label: "Goals conceded / 90", category: "goalkeeping", higherIsBetter: false, value: (p) => per90OrNull(p.stats.goalsConceded, p.minutes) },
};

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  scoring: "Scoring",
  creating: "Creating",
  passing: "Passing",
  defending: "Defending",
  goalkeeping: "Goalkeeping",
};

/** How much each category counts, per position. Each row adds up to 1. */
export const POSITION_WEIGHTS: Record<PlayerPosition, Partial<Record<CategoryKey, number>>> = {
  Attacker: { scoring: 0.5, creating: 0.3, passing: 0.05, defending: 0.15 },
  Midfielder: { scoring: 0.2, creating: 0.3, passing: 0.3, defending: 0.2 },
  Defender: { scoring: 0.05, creating: 0.15, passing: 0.3, defending: 0.5 },
  Goalkeeper: { goalkeeping: 0.8, passing: 0.2 },
};

/**
 * Percentile rank of `value` among `peers` (which include the player): the share of peers
 * below it, counting ties as half. 0–100. A lone player gets 50.
 */
export function percentileRank(value: number, peers: readonly number[]): number {
  if (peers.length === 0) return 50;
  let below = 0;
  let equal = 0;
  for (const peer of peers) {
    if (peer < value) below++;
    else if (peer === value) equal++;
  }
  return ((below + equal / 2) / peers.length) * 100;
}

/** Pull a 0–100 score towards 50 when it rests on few minutes. */
export function shrinkTowardsAverage(raw: number, minutes: number, priorMinutes = PRIOR_MINUTES): number {
  return (minutes * raw + priorMinutes * 50) / (minutes + priorMinutes);
}

export interface MetricScore {
  key: MetricKey;
  label: string;
  value: number;
  percentile: number;
}

export interface CategoryScore {
  key: CategoryKey;
  label: string;
  weight: number;
  score: number;
  metrics: MetricScore[];
}

export interface PlayerRating {
  playerId: string;
  position: PlayerPosition;
  /** Before the small-sample pull. */
  raw: number;
  rating: number;
  categories: CategoryScore[];
}

/** Ratings for every eligible player (known position, at least `minMinutes`). */
export function rateByPosition(inputs: readonly RatingInput[], minMinutes = MIN_MINUTES): Map<string, PlayerRating> {
  const ratings = new Map<string, PlayerRating>();
  const positions = Object.keys(POSITION_WEIGHTS) as PlayerPosition[];

  for (const position of positions) {
    const peers = inputs.filter((p) => p.position === position && p.minutes >= minMinutes);
    const weights = POSITION_WEIGHTS[position];
    const metricKeys = (Object.keys(METRICS) as MetricKey[]).filter((key) => weights[METRICS[key].category] !== undefined);

    // Each metric's values across peers. Lower-is-better metrics are negated, so "higher" always wins.
    const signed = (key: MetricKey, value: number) => (METRICS[key].higherIsBetter ? value : -value);
    const peerValues = new Map(
      metricKeys.map((key) => [
        key,
        peers.map((p) => METRICS[key].value(p)).filter((v): v is number => v !== null).map((v) => signed(key, v)),
      ]),
    );

    for (const player of peers) {
      const categories: CategoryScore[] = [];
      for (const [category, weight] of Object.entries(weights) as [CategoryKey, number][]) {
        const metrics: MetricScore[] = [];
        for (const key of metricKeys.filter((k) => METRICS[k].category === category)) {
          const value = METRICS[key].value(player);
          if (value === null) continue;
          metrics.push({ key, label: METRICS[key].label, value, percentile: percentileRank(signed(key, value), peerValues.get(key) ?? []) });
        }
        if (metrics.length === 0) continue; // no data for this category: leave it out
        const score = metrics.reduce((sum, m) => sum + m.percentile, 0) / metrics.length;
        categories.push({ key: category, label: CATEGORY_LABELS[category], weight, score, metrics });
      }
      if (categories.length === 0) continue;

      const totalWeight = categories.reduce((sum, c) => sum + c.weight, 0);
      const raw = categories.reduce((sum, c) => sum + c.score * c.weight, 0) / totalWeight;
      ratings.set(player.playerId, { playerId: player.playerId, position, raw, rating: shrinkTowardsAverage(raw, player.minutes), categories });
    }
  }
  return ratings;
}
