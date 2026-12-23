/**
 * Scale a raw total (goals, shots, tackles...) to a "per 90 minutes" rate.
 *
 * Why: raw totals favour players who play more. A sub with 2 goals in 90 total
 * minutes is scoring at a far higher rate than a starter with 3 goals in 900.
 *
 *   per90 = (total / minutesPlayed) * 90
 *
 * Returns null when the rate can't be calculated (no minutes played), so callers
 * must decide how to display "no data" instead of silently showing 0.
 */
export function per90(total: number, minutesPlayed: number): number | null {
  if (minutesPlayed <= 0) {
    return null;
  }
  return (total / minutesPlayed) * 90;
}
