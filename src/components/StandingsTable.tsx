import type { StandingsRow, Team } from "@/types/football";
import { FormGuide } from "@/components/FormGuide";

interface StandingsTableProps {
  rows: StandingsRow[];
  /** Only the name is used, so teams from the database (no short codes yet) work too. */
  teamsById: ReadonlyMap<string, Pick<Team, "name">>;
}

const numberCell = "px-2 py-3 text-right tabular-nums";
const wideOnly = "hidden sm:table-cell";

export function StandingsTable({ rows, teamsById }: StandingsTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">League table in position order</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <th scope="col" className="w-8 py-2 pr-2 text-right font-medium">#</th>
            <th scope="col" className="px-2 py-2 font-medium">Club</th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Played" className="no-underline">P</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Won" className="no-underline">W</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Drawn" className="no-underline">D</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Lost" className="no-underline">L</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Goals for" className="no-underline">GF</abbr></th>
            <th scope="col" className={`${numberCell} ${wideOnly} py-2 font-medium`}><abbr title="Goals against" className="no-underline">GA</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium`}><abbr title="Goal difference" className="no-underline">GD</abbr></th>
            <th scope="col" className={`${numberCell} py-2 font-medium text-chalk`}><abbr title="Points" className="no-underline">Pts</abbr></th>
            <th scope="col" className="hidden py-2 pl-4 font-medium md:table-cell">Form</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const team = teamsById.get(row.teamId);
            const gd = row.goalDifference > 0 ? `+${row.goalDifference}` : String(row.goalDifference);
            return (
              <tr key={row.teamId} className="border-b border-line/60 transition-colors hover:bg-stand/60">
                <td className={`py-3 pr-2 text-right font-display text-base font-semibold tabular-nums ${row.position === 1 ? "text-floodlight" : "text-muted"}`}>
                  {row.position}
                </td>
                <th scope="row" className="px-2 py-3 text-left font-medium whitespace-nowrap">
                  {team?.name ?? row.teamId}
                </th>
                <td className={numberCell}>{row.played}</td>
                <td className={`${numberCell} ${wideOnly}`}>{row.won}</td>
                <td className={`${numberCell} ${wideOnly}`}>{row.drawn}</td>
                <td className={`${numberCell} ${wideOnly}`}>{row.lost}</td>
                <td className={`${numberCell} ${wideOnly}`}>{row.goalsFor}</td>
                <td className={`${numberCell} ${wideOnly}`}>{row.goalsAgainst}</td>
                <td className={`${numberCell} text-muted`}>{gd}</td>
                <td className={`${numberCell} font-display text-base font-bold`}>{row.points}</td>
                <td className="hidden py-3 pl-4 md:table-cell">
                  <FormGuide form={row.form} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
