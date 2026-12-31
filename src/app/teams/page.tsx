import type { Metadata } from "next";
import { FormTable } from "@/components/FormTable";
import { SiteHeader } from "@/components/SiteHeader";
import { formTable } from "@/lib/analytics/teamForm";
import { getSeasonMatches } from "@/lib/db/server";
import { formatDate } from "@/lib/format";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;
const RECENT_MATCHES = 6;

export const metadata: Metadata = { title: "Teams · Analyball" };

export default async function TeamsPage() {
  const result = await getSeasonMatches(COMPETITION, SEASON);
  const finished = result.ok ? result.season.matches.filter((m) => m.status === "finished") : [];

  return (
    <>
      <SiteHeader current="teams" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">Team form</h1>
        {result.ok && finished.length > 0 ? (
          <>
            <p className="mt-2 text-muted">
              {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)} · {finished.length} matches played · up to{" "}
              {formatDate(finished[finished.length - 1].kickoff)} · data: API-Football
            </p>
            <p className="mt-4 max-w-prose text-sm text-muted">
              Ranked by points from each team&apos;s last {RECENT_MATCHES} matches, so it shows who is playing well now rather
              than over the whole season. Ties go to goal difference in those matches, then season points.
            </p>
            <div className="mt-8">
              <FormTable
                rows={formTable(result.season.matches, Object.keys(result.season.teamNames), RECENT_MATCHES)}
                teamNames={result.season.teamNames}
                recentCount={RECENT_MATCHES}
              />
            </div>
          </>
        ) : (
          <p className="mt-4 max-w-prose text-muted">
            Team form isn&apos;t available right now. {result.ok ? "No results have been synced yet." : "The database couldn't be reached."}
          </p>
        )}
      </main>
    </>
  );
}
