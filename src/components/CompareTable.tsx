import type { CompareGroup, CompareRow, ValueFormat } from "@/lib/analytics/compare";
import { formatNumber, formatPercent } from "@/lib/format";

interface CompareTableProps {
  groups: CompareGroup[];
  nameA: string;
  nameB: string;
}

function show(value: number | null, format: ValueFormat): string {
  if (format === "percent") return formatPercent(value);
  return formatNumber(value, format === "decimal" ? 2 : 0);
}

function Cell({ row, side, align }: { row: CompareRow; side: "a" | "b"; align: "left" | "right" }) {
  const better = row.better === side;
  return (
    <td
      className={`w-1/3 px-3 py-2.5 tabular-nums ${align === "right" ? "text-right" : "text-left"} ${
        better ? "font-display text-lg font-bold text-floodlight" : "text-chalk"
      }`}
    >
      {show(row[side], row.format)}
      {better && <span className="sr-only"> (better)</span>}
    </td>
  );
}

/** Two players' numbers either side of the measure name; the better value is highlighted. */
export function CompareTable({ groups, nameA, nameB }: CompareTableProps) {
  return (
    <div className="flex flex-col gap-10">
      {groups.map((group) => (
        <table key={group.title} className="w-full border-collapse text-sm">
          <caption className="mb-2 text-left font-display text-xl font-semibold uppercase tracking-wide">{group.title}</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">{nameA}</th>
              <th scope="col">Measure</th>
              <th scope="col">{nameB}</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr key={row.label} className="border-b border-line/60">
                <Cell row={row} side="a" align="right" />
                <th scope="row" className="px-3 py-2.5 text-center text-xs font-medium uppercase tracking-wider text-muted">
                  {row.label}
                </th>
                <Cell row={row} side="b" align="left" />
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}
