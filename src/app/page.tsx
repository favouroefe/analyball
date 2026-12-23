import { ResultsStrip } from "@/components/ResultsStrip";
import { SampleDataNotice } from "@/components/SampleDataNotice";
import { ScorersPer90 } from "@/components/ScorersPer90";
import { SiteHeader } from "@/components/SiteHeader";
import { StandingsTable } from "@/components/StandingsTable";
import { StatBlock } from "@/components/StatBlock";
import {
  sampleLatestResults,
  samplePlayers,
  sampleRecords,
  sampleRound,
  sampleSource,
  sampleTeams,
} from "@/data/sample/league";
import { buildStandings, rankScorersPer90, summariseLeague } from "@/lib/analytics/standings";

const MIN_MINUTES_FOR_RATES = 450; // five full matches

// The page only arranges things: data comes from src/data, maths from src/lib.
export default function OverviewPage() {
  const teamsById = new Map(sampleTeams.map((team) => [team.id, team]));
  const standings = buildStandings(sampleRecords);
  const summary = summariseLeague(sampleRecords);
  const scorers = rankScorersPer90(samplePlayers, MIN_MINUTES_FOR_RATES);
  const excluded = samplePlayers.filter((p) => p.minutesPlayed < MIN_MINUTES_FOR_RATES && p.goals > 0);

  return (
    <>
      <SiteHeader />
      <SampleDataNotice source={sampleSource} />
      <ResultsStrip round={sampleRound} results={sampleLatestResults} teamsById={teamsById} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">
          {sampleSource.label.replace(" (fictional)", "")}
        </h1>
        <p className="mt-2 text-muted">
          After round {sampleRound} · updated{" "}
          <time dateTime={sampleSource.updatedAt}>
            {new Date(sampleSource.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          </time>
        </p>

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

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section aria-labelledby="table-heading">
            <h2 id="table-heading" className="mb-4 font-display text-2xl font-semibold uppercase tracking-wide">
              League table
            </h2>
            <StandingsTable rows={standings} teamsById={teamsById} />
          </section>

          <section aria-labelledby="scorers-heading">
            <h2 id="scorers-heading" className="mb-4 font-display text-2xl font-semibold uppercase tracking-wide">
              Goals per 90
            </h2>
            <ScorersPer90
              ranked={scorers}
              excluded={excluded}
              minMinutes={MIN_MINUTES_FOR_RATES}
              teamsById={teamsById}
            />
          </section>
        </div>
      </main>
    </>
  );
}
