import type { MatchResult, Team } from "@/types/football";

interface ResultsStripProps {
  round: number;
  results: MatchResult[];
  teamsById: Map<string, Team>;
}

/** Latest results styled like a broadcast score bug. */
export function ResultsStrip({ round, results, teamsById }: ResultsStripProps) {
  return (
    <section aria-labelledby="results-heading" className="border-b border-line bg-pitch/60">
      <div className="mx-auto flex max-w-6xl items-center gap-4 overflow-x-auto px-4 py-3 sm:px-6">
        <h2
          id="results-heading"
          className="shrink-0 font-display text-sm font-semibold uppercase tracking-wider text-muted"
        >
          Round {round} · Full time
        </h2>
        <ul className="flex gap-3">
          {results.map((match) => {
            const home = teamsById.get(match.homeTeamId);
            const away = teamsById.get(match.awayTeamId);
            if (!home || !away) return null;
            return (
              <li key={match.id} className="flex shrink-0 items-stretch overflow-hidden rounded-sm border border-line">
                <span className="sr-only">
                  {home.name} {match.homeGoals}, {away.name} {match.awayGoals}
                </span>
                <span aria-hidden="true" className="flex items-center bg-stand px-2.5 font-display text-base font-semibold tracking-wide">
                  {home.shortName}
                </span>
                <span
                  aria-hidden="true"
                  className="flex items-center bg-floodlight px-2.5 font-display text-lg font-bold tabular-nums text-floodlight-ink"
                >
                  {match.homeGoals}–{match.awayGoals}
                </span>
                <span aria-hidden="true" className="flex items-center bg-stand px-2.5 font-display text-base font-semibold tracking-wide">
                  {away.shortName}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
