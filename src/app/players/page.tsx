import type { Metadata } from "next";
import { PlayersTable } from "@/components/PlayersTable";
import { MIN_MINUTES } from "@/lib/analytics/rating";
import { SiteHeader } from "@/components/SiteHeader";
import { getPlayerScores } from "@/lib/db/server";
import { formatDate } from "@/lib/format";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;
const MIN_MINUTES_FOR_RATES = MIN_MINUTES; // five full matches

export const metadata: Metadata = { title: "Players · Analyball" };

export default async function PlayersPage() {
  const scores = await getPlayerScores(COMPETITION, SEASON);
  const result = scores.ok ? { ok: true as const, rows: scores.scores.rows } : scores;

  return (
    <>
      <SiteHeader current="players" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">Players</h1>
        {result.ok && result.rows.length > 0 ? (
          <>
            <p className="mt-2 text-muted">
              {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)} · {result.rows.length} player seasons · matches up to{" "}
              {formatDate(result.rows.reduce((latest, r) => (r.lastMatchAt > latest ? r.lastMatchAt : latest), ""))} · data:
              API-Football
            </p>
            <div className="mt-8">
              <PlayersTable
                rows={[...result.rows].sort((a, b) => (b.stats.goals ?? -1) - (a.stats.goals ?? -1) || b.minutes - a.minutes)}
                minMinutesForRates={MIN_MINUTES_FOR_RATES}
                ratings={scores.ok ? scores.scores.ratings : {}}
                impacts={scores.ok ? scores.scores.impacts : {}}
              />
            </div>
          </>
        ) : (
          // Never fall back to invented players: say plainly that there's no data.
          <p className="mt-4 max-w-prose text-muted">
            Player statistics aren&apos;t available right now. {result.ok ? "No matches have been synced yet." : "The database couldn't be reached."}
          </p>
        )}
      </main>
    </>
  );
}
