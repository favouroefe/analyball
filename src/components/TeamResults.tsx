import type { TeamResult } from "@/lib/analytics/teamForm";
import { formatDate } from "@/lib/format";

interface TeamResultsProps {
  /** Newest first. */
  results: TeamResult[];
  teamNames: Record<string, string>;
}

const RESULT_STYLE = { W: "bg-win text-night", D: "bg-draw text-night", L: "bg-loss text-night" } as const;
const RESULT_WORD = { W: "Won", D: "Drew", L: "Lost" } as const;

export function TeamResults({ results, teamNames }: TeamResultsProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Results, newest first</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <th scope="col" className="px-2 py-2 font-medium">Date</th>
            <th scope="col" className="hidden px-2 py-2 font-medium sm:table-cell"><abbr title="Matchweek" className="no-underline">MW</abbr></th>
            <th scope="col" className="px-2 py-2 font-medium">Opponent</th>
            <th scope="col" className="px-2 py-2 font-medium">Result</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.matchId} className="border-b border-line/60">
              <td className="px-2 py-3 whitespace-nowrap text-muted">{formatDate(r.kickoff)}</td>
              <td className="hidden px-2 py-3 tabular-nums text-muted sm:table-cell">{r.matchweek ?? "–"}</td>
              <th scope="row" className="px-2 py-3 text-left font-medium whitespace-nowrap">
                {r.home ? "vs" : "at"} {teamNames[r.opponentId] ?? "Unknown club"}
              </th>
              <td className="px-2 py-3 whitespace-nowrap">
                <span className={`mr-2 inline-block w-6 rounded-sm text-center text-xs font-bold ${RESULT_STYLE[r.outcome]}`} aria-label={RESULT_WORD[r.outcome]}>
                  {r.outcome}
                </span>
                <span className="tabular-nums">{r.goalsFor}–{r.goalsAgainst}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
