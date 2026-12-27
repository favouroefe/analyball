import { StatBlock } from "@/components/StatBlock";
import type { LeagueSummary } from "@/lib/analytics/standings";

interface LeagueStatsProps {
  summary: LeagueSummary;
}

/** The row of headline league numbers above the table. */
export function LeagueStats({ summary }: LeagueStatsProps) {
  return (
    <dl className="mt-8 flex flex-wrap gap-x-8 border-y border-line">
      <StatBlock label="Matches played" value={String(summary.matchesPlayed)} />
      <StatBlock label="Goals" value={String(summary.totalGoals)} />
      <StatBlock
        label="Goals per match"
        value={summary.goalsPerMatch === null ? "–" : summary.goalsPerMatch.toFixed(2)}
      />
      <StatBlock
        label="Draws"
        value={summary.drawRate === null ? "–" : `${Math.round(summary.drawRate * 100)}%`}
        detail="of matches"
      />
    </dl>
  );
}
