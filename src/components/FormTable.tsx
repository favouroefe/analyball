import Link from "next/link";
import { FormGuide } from "@/components/FormGuide";
import type { FormRow } from "@/lib/analytics/teamForm";
import { formatNumber } from "@/lib/format";

interface FormTableProps {
  rows: FormRow[];
  teamNames: Record<string, string>;
  recentCount: number;
}

const numberCell = "px-2 py-3 text-right tabular-nums";
const wideOnly = "hidden sm:table-cell";

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

/** Teams ranked by recent form, with their season numbers alongside. */
export function FormTable({ rows, teamNames, recentCount }: FormTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Teams ranked by points in their last {recentCount} matches</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <th scope="col" className={`${numberCell} py-2 font-medium`}>#</th>
            <th scope="col" className="px-2 py-2 font-medium">Team</th>
            <th scope="col" className="px-2 py-2 font-medium">Last {recentCount}</th>
            <th scope="col" className={`${numberCell} py-2 font-medium text-chalk`}><abbr title={`Points in the last ${recentCount} matches`} className="no-underline">Form pts</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title={`Goal difference in the last ${recentCount} matches`} className="no-underline">Form GD</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Played" className="no-underline">P</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Season points" className="no-underline">Pts</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Season points per match" className="no-underline">PPM</abbr></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.teamId} className="border-b border-line/60 transition-colors hover:bg-stand/60">
              <td className={`${numberCell} text-muted`}>{index + 1}</td>
              <th scope="row" className="px-2 py-3 text-left font-medium whitespace-nowrap">
                <Link href={`/teams/${row.teamId}`} className="text-chalk hover:text-floodlight">
                  {teamNames[row.teamId] ?? "Unknown club"}
                </Link>
              </th>
              <td className="px-2 py-3">
                <FormGuide form={row.form} />
              </td>
              <td className={`${numberCell} font-display text-base font-bold text-floodlight`}>{row.recent.points}</td>
              <td className={`${numberCell} ${wideOnly}`}>{signed(row.recent.goalsFor - row.recent.goalsAgainst)}</td>
              <td className={`${numberCell} ${wideOnly} text-muted`}>{row.season.played}</td>
              <td className={numberCell}>{row.season.points}</td>
              <td className={`${numberCell} text-muted`}>{formatNumber(row.season.pointsPerMatch, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
