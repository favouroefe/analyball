import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormChart } from "@/components/FormChart";
import { FormGuide } from "@/components/FormGuide";
import { SiteHeader } from "@/components/SiteHeader";
import { StatBlock } from "@/components/StatBlock";
import { TeamResults } from "@/components/TeamResults";
import { rollingPointsPerMatch, summarise, teamResults, type FormSummary } from "@/lib/analytics/teamForm";
import { getLeagueTable, getPlayerScores, getSeasonMatches } from "@/lib/db/server";
import { formatDate, formatNumber } from "@/lib/format";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;
const ROLLING_WINDOW = 5;
const TOP_PLAYERS = 5;

export default function TeamPage({ params }: PageProps<"/teams/[id]">) {
  return (
    <>
      <SiteHeader current="teams" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <Suspense fallback={<p className="text-muted">Loading team…</p>}>
          {params.then(({ id }) => (
            <TeamView id={id} />
          ))}
        </Suspense>
      </main>
    </>
  );
}

function record(s: FormSummary): string {
  return `${s.won}W ${s.drawn}D ${s.lost}L`;
}

async function TeamView({ id }: { id: string }) {
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const [result, table, scores] = await Promise.all([
    getSeasonMatches(COMPETITION, SEASON),
    getLeagueTable(COMPETITION, SEASON),
    getPlayerScores(COMPETITION, SEASON),
  ]);
  if (!result.ok) {
    return <p className="max-w-prose text-muted">This team&apos;s results aren&apos;t available right now. The database couldn&apos;t be reached.</p>;
  }
  const { matches, teamNames } = result.season;
  const name = teamNames[id];
  if (name === undefined) notFound(); // not a team in this season

  const results = teamResults(matches, id);
  const season = summarise(results);
  const home = summarise(results.filter((r) => r.home));
  const away = summarise(results.filter((r) => !r.home));
  const rolling = rollingPointsPerMatch(results, ROLLING_WINDOW);
  const position = table.ok ? table.standings.rows.find((r) => r.teamId === id)?.position : undefined;
  const perMatch = (n: number) => formatNumber(season.played > 0 ? n / season.played : null, 2);

  const topPlayers = scores.ok
    ? scores.scores.rows
        .filter((r) => r.teamId === id && scores.scores.ratings[r.playerId])
        .sort((a, b) => scores.scores.ratings[b.playerId].rating - scores.scores.ratings[a.playerId].rating)
        .slice(0, TOP_PLAYERS)
    : [];

  return (
    <>
      <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">{name}</h1>
      <p className="mt-2 text-muted">
        {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)}
        {position !== undefined && <> · {position}{ordinal(position)} in the table</>}
        {results.length > 0 && <> · results up to {formatDate(results[results.length - 1].kickoff)}</>} · data: API-Football
      </p>

      {results.length === 0 ? (
        <p className="mt-8 max-w-prose text-muted">No results synced yet for this team.</p>
      ) : (
        <>
          <dl className="mt-8 flex flex-wrap gap-x-8 border-y border-line">
            <StatBlock label="Points" value={String(season.points)} detail={`${record(season)} in ${season.played}`} />
            <StatBlock label="Points / match" value={formatNumber(season.pointsPerMatch, 2)} />
            <StatBlock label="Scored / match" value={perMatch(season.goalsFor)} detail={`${season.goalsFor} goals`} />
            <StatBlock label="Conceded / match" value={perMatch(season.goalsAgainst)} detail={`${season.goalsAgainst} goals`} />
            <div className="flex flex-col gap-2 py-4 pr-6">
              <dt className="text-sm text-muted">Last 5</dt>
              <dd>
                <FormGuide form={results.slice(-5).map((r) => r.outcome)} />
              </dd>
            </div>
          </dl>

          <section aria-labelledby="trend-heading" className="mt-12">
            <h2 id="trend-heading" className="mb-4 font-display text-2xl font-semibold uppercase tracking-wide">
              Form through the season
            </h2>
            <FormChart results={results} rolling={rolling} window={ROLLING_WINDOW} seasonAverage={season.pointsPerMatch} opponentNames={teamNames} />
          </section>

          <section aria-labelledby="split-heading" className="mt-12">
            <h2 id="split-heading" className="font-display text-2xl font-semibold uppercase tracking-wide">
              Home and away
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-8 sm:grid-cols-4">
              <StatBlock label="Home points / match" value={formatNumber(home.pointsPerMatch, 2)} detail={`${record(home)} · ${home.goalsFor}–${home.goalsAgainst}`} />
              <StatBlock label="Away points / match" value={formatNumber(away.pointsPerMatch, 2)} detail={`${record(away)} · ${away.goalsFor}–${away.goalsAgainst}`} />
            </dl>
          </section>

          {topPlayers.length > 0 && scores.ok && (
            <section aria-labelledby="players-heading" className="mt-12">
              <h2 id="players-heading" className="font-display text-2xl font-semibold uppercase tracking-wide">
                Top-rated players
              </h2>
              <ol className="mt-4 divide-y divide-line/60 border-y border-line">
                {topPlayers.map((row) => (
                  <li key={row.playerId} className="flex items-baseline justify-between gap-4 py-3">
                    <span>
                      <Link href={`/players/${row.playerId}`} className="font-medium text-chalk hover:text-floodlight">
                        {row.player.name}
                      </Link>
                      <span className="ml-2 text-sm text-muted">
                        {row.position ?? ""} · {row.minutes} min
                      </span>
                    </span>
                    <span className="font-display text-xl font-bold tabular-nums text-floodlight">
                      {Math.round(scores.scores.ratings[row.playerId].rating)}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-sm text-muted">Analyball rating (0–100, against the same position), from the player matches synced so far.</p>
            </section>
          )}

          <section aria-labelledby="results-heading" className="mt-12">
            <h2 id="results-heading" className="mb-4 font-display text-2xl font-semibold uppercase tracking-wide">
              Results
            </h2>
            <TeamResults results={[...results].reverse()} teamNames={teamNames} />
          </section>
        </>
      )}
    </>
  );
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return "th";
  return ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
}
