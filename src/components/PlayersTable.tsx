import Link from "next/link";
import type { PlayerImpact } from "@/lib/analytics/impact";
import { per90OrNull } from "@/lib/analytics/playerRates";
import type { PlayerRating } from "@/lib/analytics/rating";
import type { PlayerSeasonRow } from "@/lib/db/loadPlayers";
import { formatNumber } from "@/lib/format";

interface PlayersTableProps {
  rows: PlayerSeasonRow[];
  /** Per-90 rates are shown only from this many minutes; fewer minutes make them noise. */
  minMinutesForRates: number;
  ratings: Record<string, PlayerRating>;
  impacts: Record<string, PlayerImpact>;
}

const numberCell = "px-2 py-3 text-right tabular-nums";
const wideOnly = "hidden sm:table-cell";
const SHORT_POSITION = { Goalkeeper: "GK", Defender: "DF", Midfielder: "MF", Attacker: "FW" } as const;

export function PlayersTable({ rows, minMinutesForRates, ratings, impacts }: PlayersTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Players with their Analyball rating and impact</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <th scope="col" className="px-2 py-2 font-medium">Player</th>
            <th scope="col" className={`px-2 py-2 font-medium ${wideOnly}`}>Club</th>
            <th scope="col" className="px-2 py-2 font-medium"><abbr title="Position" className="no-underline">Pos</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Appearances" className="no-underline">Apps</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Minutes" className="no-underline">Min</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium text-chalk`}><abbr title="Goals" className="no-underline">G</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Assists" className="no-underline">A</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title={`Goals + assists per 90 minutes (${minMinutesForRates}+ minutes)`} className="no-underline">G+A/90</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium text-chalk`}><abbr title="Analyball rating, 0–100, against the same position" className="no-underline">Rating</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Team results with them on the pitch, 0–100" className="no-underline">Impact</abbr></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { goals, assists } = row.stats;
            const involvement = goals === null && assists === null ? null : (goals ?? 0) + (assists ?? 0);
            const rate = row.minutes >= minMinutesForRates ? per90OrNull(involvement, row.minutes) : null;
            return (
              <tr key={`${row.playerId}-${row.teamId}`} className="border-b border-line/60 transition-colors hover:bg-stand/60">
                <th scope="row" className="px-2 py-3 text-left font-medium whitespace-nowrap">
                  <Link href={`/players/${row.playerId}`} className="text-chalk hover:text-floodlight">
                    {row.player.name}
                  </Link>
                </th>
                <td className={`px-2 py-3 whitespace-nowrap text-muted ${wideOnly}`}>{row.teamName}</td>
                <td className="px-2 py-3 text-muted">{row.position ? SHORT_POSITION[row.position] : "–"}</td>
                <td className={`${numberCell} ${wideOnly}`}>{row.matches}</td>
                <td className={numberCell}>{row.minutes}</td>
                <td className={`${numberCell} font-display text-base font-bold`}>{formatNumber(goals)}</td>
                <td className={numberCell}>{formatNumber(assists)}</td>
                <td className={`${numberCell} ${wideOnly} text-muted`}>{formatNumber(rate, 2)}</td>
                <td className={`${numberCell} font-display text-base font-bold text-floodlight`}>{formatNumber(ratings[row.playerId]?.rating ?? null)}</td>
                <td className={`${numberCell} ${wideOnly}`}>{formatNumber(impacts[row.playerId]?.impact ?? null)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
