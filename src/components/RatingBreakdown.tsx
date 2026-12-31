import type { PlayerImpact } from "@/lib/analytics/impact";
import type { PlayerRating } from "@/lib/analytics/rating";
import { formatNumber } from "@/lib/format";

interface RatingBreakdownProps {
  rating: PlayerRating | undefined;
  impact: PlayerImpact | undefined;
  minMinutes: number;
}

/** A horizontal 0–100 bar with its number, so a breakdown reads at a glance. */
function ScoreBar({ label, score, detail }: { label: string; score: number; detail?: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,10rem)_1fr_2.5rem] items-center gap-3 py-1.5 text-sm">
      <span className="truncate text-muted" title={detail}>{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-stand" aria-hidden="true">
        <span className="block h-full rounded-full bg-floodlight" style={{ width: `${Math.round(score)}%` }} />
      </span>
      <span className="text-right tabular-nums">{Math.round(score)}</span>
    </div>
  );
}

function BigScore({ label, value, detail }: { label: string; value: number | undefined; detail: string }) {
  return (
    <div className="flex flex-col gap-1 py-4 pr-10">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-display text-6xl font-bold leading-none tabular-nums text-floodlight">{value === undefined ? "–" : Math.round(value)}</dd>
      <dd className="max-w-56 text-xs text-muted">{detail}</dd>
    </div>
  );
}

export function RatingBreakdown({ rating, impact, minMinutes }: RatingBreakdownProps) {
  if (!rating && !impact) {
    return <p className="mt-4 max-w-prose text-muted">Scores appear once a player has {minMinutes}+ minutes.</p>;
  }
  return (
    <>
      <dl className="mt-4 flex flex-wrap border-y border-line">
        <BigScore
          label="Rating"
          value={rating?.rating}
          detail={rating ? `How well they do the job of ${rating.position.toLowerCase()}s, compared with other ${rating.position.toLowerCase()}s. 0–100.` : "Not enough data."}
        />
        <BigScore
          label="Impact"
          value={impact?.impact}
          detail="How their team does with them on the pitch versus without, against all players. 0–100."
        />
      </dl>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        {rating && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Rating breakdown</h3>
            {rating.categories.map((category) => (
              <details key={category.key} className="border-b border-line/60 py-1">
                <summary className="cursor-pointer list-none">
                  <ScoreBar label={`${category.label} · ${Math.round(category.weight * 100)}%`} score={category.score} detail="Category score (share of the rating in %)" />
                </summary>
                <div className="pb-2 pl-4">
                  {category.metrics.map((metric) => (
                    <ScoreBar key={metric.key} label={metric.label} score={metric.percentile} detail="Percentile among the same position" />
                  ))}
                </div>
              </details>
            ))}
            <p className="mt-3 text-xs text-muted">
              Each bar is a percentile: better than that share of {rating.position.toLowerCase()}s with {minMinutes}+ minutes. Click a category for its stats.
              Raw rating {formatNumber(rating.raw, 0)}, pulled towards 50 for fewer minutes.
            </p>
          </div>
        )}
        {impact && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Impact breakdown</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-muted">
                  <th scope="col" className="py-1 font-medium">Per match</th>
                  <th scope="col" className="py-1 text-right font-medium">With</th>
                  <th scope="col" className="py-1 text-right font-medium">Without</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr className="border-t border-line/60">
                  <th scope="row" className="py-2 text-left font-normal text-muted">Team points</th>
                  <td className="py-2 text-right">{impact.pointsOn.toFixed(2)}</td>
                  <td className="py-2 text-right">{impact.pointsOff.toFixed(2)}</td>
                </tr>
                <tr className="border-t border-line/60">
                  <th scope="row" className="py-2 text-left font-normal text-muted">Team goal difference</th>
                  <td className="py-2 text-right">{signed(impact.goalDifferenceOn)}</td>
                  <td className="py-2 text-right">{signed(impact.goalDifferenceOff)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">
              Each match is shared out by minutes played (we don&apos;t know when goals were scored). &ldquo;Without&rdquo; is pulled towards the team&apos;s average when they rarely miss a minute.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}`;
}
