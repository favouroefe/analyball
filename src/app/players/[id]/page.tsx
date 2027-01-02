import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlayerMatchLog } from "@/components/PlayerMatchLog";
import { RatingBreakdown } from "@/components/RatingBreakdown";
import { SiteHeader } from "@/components/SiteHeader";
import { StatBlock } from "@/components/StatBlock";
import { playerRates } from "@/lib/analytics/playerRates";
import { MIN_MINUTES } from "@/lib/analytics/rating";
import { combineTotals } from "@/lib/db/playerSeasonRows";
import { getPlayerProfile, getPlayerScores } from "@/lib/db/server";
import { ageOn, formatDate, formatNumber, formatPercent } from "@/lib/format";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;
const SEASON_START = "2024-08-01T00:00:00Z";
const MIN_MINUTES_FOR_RATES = MIN_MINUTES;

export default function PlayerPage({ params }: PageProps<"/players/[id]">) {
  return (
    <>
      <SiteHeader current="players" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        {/* The id is only known per request, so the profile streams in behind a fallback. */}
        <Suspense fallback={<p className="text-muted">Loading player…</p>}>
          {params.then(({ id }) => (
            <PlayerProfileView id={id} />
          ))}
        </Suspense>
      </main>
    </>
  );
}

async function PlayerProfileView({ id }: { id: string }) {
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound(); // ids are positive whole numbers
  const [result, scores] = await Promise.all([getPlayerProfile(id, COMPETITION, SEASON), getPlayerScores(COMPETITION, SEASON)]);
  if (!result.ok) {
    return <p className="max-w-prose text-muted">This player&apos;s statistics aren&apos;t available right now. The database couldn&apos;t be reached.</p>;
  }
  if (result.profile === null) notFound();

  const { player, seasons, matches, teamNames } = result.profile;
  const total = combineTotals(seasons);
  const rates = playerRates(total);
  const age = ageOn(player.birthDate, SEASON_START);
  const smallSample = total.minutes < MIN_MINUTES_FOR_RATES;
  const details = [
    seasons[0]?.position,
    seasons.map((s) => s.teamName).join(" → "),
    player.nationality,
    player.birthDate && `born ${formatDate(player.birthDate)}${age !== null ? ` (${age} at the start of the season)` : ""}`,
  ].filter(Boolean);

  return (
    <>
      <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">{player.name}</h1>
      <p className="mt-2 text-muted">{details.join(" · ")}</p>

      {seasons.length === 0 ? (
        <p className="mt-8 max-w-prose text-muted">
          No {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)} minutes in the matches synced so far.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">
            {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)} · matches up to {formatDate(matches[0]?.kickoff ?? seasons[0].lastMatchAt)} · data: API-Football
          </p>
          <Link href={`/compare?a=${player.id}`} className="mt-3 inline-block font-display text-sm font-semibold uppercase tracking-wider text-floodlight hover:underline">
            Compare with another player →
          </Link>

          <dl className="mt-8 flex flex-wrap gap-x-8 border-y border-line">
            <StatBlock label="Appearances" value={String(total.matches)} detail={`${total.starts} starts`} />
            <StatBlock label="Minutes" value={String(total.minutes)} />
            <StatBlock label="Goals" value={formatNumber(total.stats.goals)} />
            <StatBlock label="Assists" value={formatNumber(total.stats.assists)} />
          </dl>

          <section aria-labelledby="scores-heading" className="mt-12">
            <h2 id="scores-heading" className="font-display text-2xl font-semibold uppercase tracking-wide">
              Analyball scores
            </h2>
            {scores.ok ? (
              <RatingBreakdown rating={scores.scores.ratings[player.id]} impact={scores.scores.impacts[player.id]} minMinutes={MIN_MINUTES} />
            ) : (
              <p className="mt-4 text-muted">Scores aren&apos;t available right now.</p>
            )}
          </section>

          <section aria-labelledby="rates-heading" className="mt-12">
            <h2 id="rates-heading" className="font-display text-2xl font-semibold uppercase tracking-wide">
              Per 90 minutes and accuracy
            </h2>
            {smallSample && (
              <p className="mt-2 text-sm text-muted">
                Fewer than {MIN_MINUTES_FOR_RATES} minutes: rates this early can swing a lot.
              </p>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-x-8 sm:grid-cols-3 lg:grid-cols-5">
              <StatBlock label="Goals / 90" value={formatNumber(rates.goalsPer90, 2)} />
              <StatBlock label="Assists / 90" value={formatNumber(rates.assistsPer90, 2)} />
              <StatBlock label="Shots / 90" value={formatNumber(rates.shotsPer90, 2)} />
              <StatBlock label="Key passes / 90" value={formatNumber(rates.keyPassesPer90, 2)} />
              <StatBlock label="Tackles + int. / 90" value={formatNumber(sumOrNull(rates.tacklesPer90, rates.interceptionsPer90), 2)} />
              <StatBlock label="Shots on target" value={formatPercent(rates.shotAccuracy)} />
              <StatBlock label="Pass accuracy" value={formatPercent(rates.passAccuracy)} />
              <StatBlock label="Duels won" value={formatPercent(rates.duelWinRate)} />
              <StatBlock label="Dribbles completed" value={formatPercent(rates.dribbleSuccess)} />
              {total.stats.saves !== null && total.stats.saves > 0 && <StatBlock label="Saves" value={String(total.stats.saves)} />}
            </dl>
          </section>

          <section aria-labelledby="log-heading" className="mt-12">
            <h2 id="log-heading" className="mb-4 font-display text-2xl font-semibold uppercase tracking-wide">
              Match log
            </h2>
            <PlayerMatchLog matches={matches} teamNames={teamNames} />
          </section>
        </>
      )}
    </>
  );
}

function sumOrNull(a: number | null, b: number | null): number | null {
  return a === null && b === null ? null : (a ?? 0) + (b ?? 0);
}
