import type { PlayerMatchLine } from "@/lib/db/playerSeasonRows";
import { formatDate, formatNumber } from "@/lib/format";

interface PlayerMatchLogProps {
  matches: PlayerMatchLine[];
  teamNames: ReadonlyMap<string, string>;
}

const RESULT_STYLE = { W: "bg-win text-night", D: "bg-draw text-night", L: "bg-loss text-night" } as const;
const numberCell = "px-2 py-3 text-right tabular-nums";

export function PlayerMatchLog({ matches, teamNames }: PlayerMatchLogProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Matches played, newest first</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <th scope="col" className="px-2 py-2 font-medium">Date</th>
            <th scope="col" className="px-2 py-2 font-medium">Opponent</th>
            <th scope="col" className="px-2 py-2 font-medium">Result</th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Minutes" className="no-underline">Min</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Goals" className="no-underline">G</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Assists" className="no-underline">A</abbr></th>
          </tr>
        </thead>
        <tbody>
          {matches.map((m) => {
            const outcome = m.goalsFor > m.goalsAgainst ? "W" : m.goalsFor < m.goalsAgainst ? "L" : "D";
            return (
              <tr key={m.matchId} className="border-b border-line/60">
                <td className="px-2 py-3 whitespace-nowrap text-muted">{formatDate(m.kickoff)}</td>
                <th scope="row" className="px-2 py-3 text-left font-medium whitespace-nowrap">
                  {m.home ? "vs" : "at"} {teamNames.get(m.opponentId) ?? "Unknown club"}
                </th>
                <td className="px-2 py-3 whitespace-nowrap">
                  <span className={`mr-2 inline-block w-6 rounded-sm text-center text-xs font-bold ${RESULT_STYLE[outcome]}`} aria-label={{ W: "Won", D: "Drew", L: "Lost" }[outcome]}>
                    {outcome}
                  </span>
                  <span className="tabular-nums">{m.goalsFor}–{m.goalsAgainst}</span>
                </td>
                <td className={numberCell}>
                  {m.minutes}
                  {!m.started && <span className="ml-1 text-xs text-muted" title="Came on as a substitute">sub</span>}
                </td>
                <td className={numberCell}>{formatNumber(m.goals)}</td>
                <td className={numberCell}>{formatNumber(m.assists)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
