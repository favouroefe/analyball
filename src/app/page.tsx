import { LeagueStats } from "@/components/LeagueStats";
import { OverviewHeading } from "@/components/OverviewHeading";
import { ResultsStrip } from "@/components/ResultsStrip";
import { SampleDataNotice } from "@/components/SampleDataNotice";
import { ScorersPer90 } from "@/components/ScorersPer90";
import { SiteHeader } from "@/components/SiteHeader";
import { StandingsTable } from "@/components/StandingsTable";
import {
  sampleLatestResults,
  samplePlayers,
  sampleRecords,
  sampleRound,
  sampleSource,
  sampleTeams,
} from "@/data/sample/league";
import { buildStandings, rankScorersPer90, summariseLeague } from "@/lib/analytics/standings";
import { getLeagueTable } from "@/lib/db/server";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey, type StandingsResult } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;
const MIN_MINUTES_FOR_RATES = 450; // five full matches

// The page only arranges things: data comes from src/lib/db or src/data, maths from src/lib/analytics.
export default async function OverviewPage() {
  const table = await getLeagueTable(COMPETITION, SEASON);

  return (
    <>
      <SiteHeader current="overview" />
      {table.ok ? <LiveOverview standings={table.standings} /> : <SampleOverview />}
    </>
  );
}

/** Real data from our database. Only things we actually have real data for are shown. */
function LiveOverview({ standings }: { standings: StandingsResult }) {
  const teamsById = new Map(standings.teams.map((team) => [team.id, team]));
  const matchweek = Math.max(...standings.rows.map((row) => row.played));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
      <OverviewHeading
        title={`${COMPETITION_NAMES[COMPETITION]} ${formatSeason(SEASON)}`}
        progress={`After matchweek ${matchweek}`}
        updatedAt={standings.source.updatedAt}
        attribution="API-Football"
      />
      {/* StandingsRow includes every TeamRecord field, so the same summary maths works on real rows. */}
      <LeagueStats summary={summariseLeague(standings.rows)} />

      <section aria-labelledby="table-heading" className="mt-12">
        <h2 id="table-heading" className="mb-4 font-display text-2xl font-semibold uppercase tracking-wide">
          League table
        </h2>
        <StandingsTable rows={standings.rows} teamsById={teamsById} />
      </section>
    </main>
  );
}

/** The fictional sample league: shown when the database is unavailable or not synced yet. */
function SampleOverview() {
  const teamsById = new Map(sampleTeams.map((team) => [team.id, team]));
  const standings = buildStandings(sampleRecords);
  const scorers = rankScorersPer90(samplePlayers, MIN_MINUTES_FOR_RATES);
  const excluded = samplePlayers.filter((p) => p.minutesPlayed < MIN_MINUTES_FOR_RATES && p.goals > 0);

  return (
    <>
      <SampleDataNotice source={sampleSource} />
      <ResultsStrip round={sampleRound} results={sampleLatestResults} teamsById={teamsById} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <OverviewHeading
          title={sampleSource.label.replace(" (fictional)", "")}
          progress={`After round ${sampleRound}`}
          updatedAt={sampleSource.updatedAt}
        />
        <LeagueStats summary={summariseLeague(sampleRecords)} />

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
