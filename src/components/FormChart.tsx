import type { TeamResult } from "@/lib/analytics/teamForm";
import { formatDate } from "@/lib/format";

interface FormChartProps {
  results: TeamResult[];
  /** Rolling points per match after each result (same order as results). */
  rolling: number[];
  window: number;
  seasonAverage: number | null;
  opponentNames: Record<string, string>;
}

const WIDTH = 720;
const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 28, left: 36 };
const MAX = 3;

/** Rolling points per match through the season, as an inline SVG line. Results list below is the table view. */
export function FormChart({ results, rolling, window, seasonAverage, opponentNames }: FormChartProps) {
  if (results.length < 2) return <p className="text-sm text-muted">Not enough matches for a trend yet.</p>;

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / (results.length - 1)) * plotW;
  const y = (v: number) => PAD.top + (1 - v / MAX) * plotH;
  const path = rolling.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const best = Math.max(...rolling);
  const worst = Math.min(...rolling);
  const step = plotW / (results.length - 1);
  const ticks = results.map((_, i) => i).filter((i) => (i + 1) % 5 === 0 || i === 0);

  return (
    <figure>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-labelledby="form-chart-caption">
        {[0, 1, 2, 3].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(v)} dy="0.35em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
              {v}
            </text>
          </g>
        ))}
        {ticks.map((i) => (
          <text key={i} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-muted text-[11px] tabular-nums">
            {i + 1}
          </text>
        ))}
        {seasonAverage !== null && (
          <line
            x1={PAD.left}
            x2={WIDTH - PAD.right}
            y1={y(seasonAverage)}
            y2={y(seasonAverage)}
            className="stroke-muted"
            strokeWidth={1}
            strokeDasharray="4 4"
          />
        )}
        <path d={path} fill="none" className="stroke-floodlight" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {/* Hover targets: one full-height column per match, wider than the line itself. */}
        {results.map((r, i) => (
          <g key={r.matchId} className="group">
            <rect x={x(i) - step / 2} y={PAD.top} width={step} height={plotH} fill="transparent" />
            <circle cx={x(i)} cy={y(rolling[i])} r={4} className="fill-floodlight stroke-night opacity-0 group-hover:opacity-100" strokeWidth={2} />
            <title>
              {`Match ${i + 1}, ${formatDate(r.kickoff)}: ${r.outcome} ${r.goalsFor}–${r.goalsAgainst} ${r.home ? "vs" : "at"} ${
                opponentNames[r.opponentId] ?? "Unknown"
              } · last ${window}: ${rolling[i].toFixed(2)} pts/match`}
            </title>
          </g>
        ))}
      </svg>
      <figcaption id="form-chart-caption" className="mt-2 text-sm text-muted">
        Points per match over the last {window} matches, after each match (0–3; x-axis = match number).
        {seasonAverage !== null && <> Dashed line: season average, {seasonAverage.toFixed(2)}.</>} Best run {best.toFixed(2)}, worst{" "}
        {worst.toFixed(2)}.
      </figcaption>
    </figure>
  );
}
