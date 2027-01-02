// Side-by-side comparison of two players: one row per measure, with the better side marked.
// Pure: season totals, rating and impact in; display-ready rows out.

import { CATEGORY_LABELS, type CategoryKey, type PlayerRating } from "./rating.ts";
import type { PlayerImpact } from "./impact.ts";
import { playerRates, type RateInput } from "./playerRates.ts";

export interface CompareSide extends RateInput {
  matches: number;
  rating: PlayerRating | undefined;
  impact: PlayerImpact | undefined;
}

export type ValueFormat = "int" | "decimal" | "percent";

export interface CompareRow {
  label: string;
  a: number | null;
  b: number | null;
  format: ValueFormat;
  /** Which side is better; null for a tie, a missing value, or a measure with no "better" (minutes). */
  better: "a" | "b" | null;
}

export interface CompareGroup {
  title: string;
  rows: CompareRow[];
}

/** Decimal places each format is shown with (percent values are fractions, shown as whole percents). */
const SHOWN_DECIMALS: Record<ValueFormat, number> = { int: 0, decimal: 2, percent: 2 };

function row(label: string, a: number | null, b: number | null, format: ValueFormat, ranked = true): CompareRow {
  // Compare what the reader sees: two values that both display as 45 are a tie.
  const shown = (v: number) => Number(v.toFixed(SHOWN_DECIMALS[format]));
  const better = !ranked || a === null || b === null || shown(a) === shown(b) ? null : shown(a) > shown(b) ? "a" : "b";
  return { label, a, b, format, better };
}

function sum(x: number | null, y: number | null): number | null {
  return x === null || y === null ? null : x + y;
}

export function compareRows(a: CompareSide, b: CompareSide): CompareGroup[] {
  const ra = playerRates(a);
  const rb = playerRates(b);

  // Categories either player has, in the standard order.
  const keys = (Object.keys(CATEGORY_LABELS) as CategoryKey[]).filter((key) =>
    [a, b].some((side) => side.rating?.categories.some((c) => c.key === key)),
  );
  const category = (side: CompareSide, key: CategoryKey) => side.rating?.categories.find((c) => c.key === key)?.score ?? null;

  return [
    {
      title: "Analyball scores",
      rows: [
        row("Rating", a.rating?.rating ?? null, b.rating?.rating ?? null, "int"),
        row("Impact", a.impact?.impact ?? null, b.impact?.impact ?? null, "int"),
        ...keys.map((key) => row(CATEGORY_LABELS[key], category(a, key), category(b, key), "int")),
      ],
    },
    {
      title: "Season",
      rows: [
        row("Appearances", a.matches, b.matches, "int", false),
        row("Minutes", a.minutes, b.minutes, "int", false),
        row("Goals", a.stats.goals, b.stats.goals, "int"),
        row("Assists", a.stats.assists, b.stats.assists, "int"),
      ],
    },
    {
      title: "Per 90 minutes",
      rows: [
        row("Goals", ra.goalsPer90, rb.goalsPer90, "decimal"),
        row("Assists", ra.assistsPer90, rb.assistsPer90, "decimal"),
        row("Shots", ra.shotsPer90, rb.shotsPer90, "decimal"),
        row("Key passes", ra.keyPassesPer90, rb.keyPassesPer90, "decimal"),
        row("Tackles + interceptions", sum(ra.tacklesPer90, ra.interceptionsPer90), sum(rb.tacklesPer90, rb.interceptionsPer90), "decimal"),
      ],
    },
    {
      title: "Accuracy",
      rows: [
        row("Shots on target", ra.shotAccuracy, rb.shotAccuracy, "percent"),
        row("Pass accuracy", ra.passAccuracy, rb.passAccuracy, "percent"),
        row("Duels won", ra.duelWinRate, rb.duelWinRate, "percent"),
        row("Dribbles completed", ra.dribbleSuccess, rb.dribbleSuccess, "percent"),
      ],
    },
  ];
}
