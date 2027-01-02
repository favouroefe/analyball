import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PlayerFilters } from "@/components/PlayerFilters";
import { PlayersTable } from "@/components/PlayersTable";
import { SiteHeader } from "@/components/SiteHeader";
import { filterPlayers, parseFilters, sortPlayers } from "@/lib/analytics/discovery";
import { MIN_MINUTES } from "@/lib/analytics/rating";
import { getPlayerScores } from "@/lib/db/server";
import { formatDate } from "@/lib/format";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;
const MIN_MINUTES_FOR_RATES = MIN_MINUTES; // five full matches

export const metadata: Metadata = { title: "Players · Analyball" };

export default function PlayersPage({ searchParams }: PageProps<"/players">) {
  return (
    <>
      <SiteHeader current="players" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">Players</h1>
          <Link href="/compare" className="font-display text-sm font-semibold uppercase tracking-wider text-floodlight hover:underline">
            Compare two players →
          </Link>
        </div>
        {/* Filters come from the URL, which is only known per request. */}
        <Suspense fallback={<p className="mt-4 text-muted">Loading players…</p>}>
          {searchParams.then((params) => (
            <PlayersList params={params} />
          ))}
        </Suspense>
      </main>
    </>
  );
}

async function PlayersList({ params }: { params: Record<string, string | string[] | undefined> }) {
  const scores = await getPlayerScores(COMPETITION, SEASON);
  if (!scores.ok || scores.scores.rows.length === 0) {
    // Never fall back to invented players: say plainly that there's no data.
    return (
      <p className="mt-4 max-w-prose text-muted">
        Player statistics aren&apos;t available right now. {scores.ok ? "No matches have been synced yet." : "The database couldn't be reached."}
      </p>
    );
  }

  const { rows, ratings, impacts } = scores.scores;
  const filters = parseFilters(params);
  const shown = sortPlayers(filterPlayers(rows, filters), filters.sort, ratings, impacts);
  const teams = [...new Map(rows.map((r) => [r.teamId, r.teamName])).entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const latest = rows.reduce((max, r) => (r.lastMatchAt > max ? r.lastMatchAt : max), "");

  return (
    <>
      <p className="mt-2 text-muted">
        {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)} · matches up to {formatDate(latest)} · data: API-Football
      </p>
      <div className="mt-8">
        <PlayerFilters filters={filters} teams={teams} />
      </div>
      <p className="mt-6 text-sm text-muted" aria-live="polite">
        Showing {shown.length} of {rows.length} player seasons
      </p>
      {shown.length > 0 ? (
        <div className="mt-2">
          <PlayersTable rows={shown} minMinutesForRates={MIN_MINUTES_FOR_RATES} ratings={ratings} impacts={impacts} />
        </div>
      ) : (
        <p className="mt-4 text-muted">No players match these filters.</p>
      )}
    </>
  );
}
