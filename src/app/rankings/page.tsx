import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { MIN_MINUTES, POSITION_WEIGHTS, CATEGORY_LABELS, PRIOR_MINUTES, type CategoryKey } from "@/lib/analytics/rating";
import { getPlayerScores } from "@/lib/db/server";
import type { PlayerSeasonRow } from "@/lib/db/loadPlayers";
import type { PlayerScores } from "@/lib/db/loadScores";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey, type PlayerPosition } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;
const TOP = 10;
const POSITIONS: { key: PlayerPosition; plural: string }[] = [
  { key: "Attacker", plural: "Attackers" },
  { key: "Midfielder", plural: "Midfielders" },
  { key: "Defender", plural: "Defenders" },
  { key: "Goalkeeper", plural: "Goalkeepers" },
];

export const metadata: Metadata = { title: "Rankings · Analyball" };

interface Ranked {
  playerId: string;
  name: string;
  club: string;
  score: number;
}

function RankList({ title, items }: { title: string; items: Ranked[] }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-3 font-display text-2xl font-semibold uppercase tracking-wide">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">No eligible players yet.</p>
      ) : (
        <ol className="text-sm">
          {items.map((item, i) => (
            <li key={item.playerId} className="grid grid-cols-[1.75rem_1fr_auto] items-baseline gap-2 border-b border-line/60 py-2">
              <span className={`text-right font-display font-semibold tabular-nums ${i === 0 ? "text-floodlight" : "text-muted"}`}>{i + 1}</span>
              <span className="min-w-0 truncate">
                <Link href={`/players/${item.playerId}`} className="font-medium text-chalk hover:text-floodlight">{item.name}</Link>
                <span className="text-muted"> · {item.club}</span>
              </span>
              <span className="font-display text-lg font-bold tabular-nums">{Math.round(item.score)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default async function RankingsPage() {
  const result = await getPlayerScores(COMPETITION, SEASON);

  return (
    <>
      <SiteHeader current="rankings" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">Rankings</h1>
        {!result.ok ? (
          <p className="mt-4 text-muted">Rankings aren&apos;t available right now. The database couldn&apos;t be reached.</p>
        ) : (
          <RankingsContent {...result.scores} />
        )}
      </main>
    </>
  );
}

function RankingsContent({ ratings, impacts, rows }: PlayerScores) {
  // Name and main club (most minutes) per player.
  const main = new Map<string, PlayerSeasonRow>();
  for (const row of rows) if ((main.get(row.playerId)?.minutes ?? -1) < row.minutes) main.set(row.playerId, row);
  const describe = (playerId: string) => ({ name: main.get(playerId)?.player.name ?? "Unknown", club: main.get(playerId)?.teamName ?? "" });

  const byRating = Object.values(ratings).sort((a, b) => b.rating - a.rating);
  const byImpact = Object.values(impacts).sort((a, b) => b.impact - a.impact);

  return (
    <>
      <p className="mt-2 text-muted">
        {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)} · players with {MIN_MINUTES}+ minutes · data: API-Football
      </p>

      <div className="mt-10 grid gap-x-12 gap-y-12 md:grid-cols-2">
        {POSITIONS.map(({ key, plural }) => (
          <RankList
            key={key}
            title={`Top ${plural.toLowerCase()}`}
            items={byRating.filter((r) => r.position === key).slice(0, TOP).map((r) => ({ playerId: r.playerId, ...describe(r.playerId), score: r.rating }))}
          />
        ))}
        <RankList title="Most impact, any position" items={byImpact.slice(0, TOP).map((r) => ({ playerId: r.playerId, ...describe(r.playerId), score: r.impact }))} />
      </div>

      <section aria-labelledby="how-heading" className="mt-16 max-w-prose">
        <h2 id="how-heading" className="font-display text-2xl font-semibold uppercase tracking-wide">How the scores work</h2>
        <h3 className="mt-4 font-semibold">Rating: doing your position&apos;s job</h3>
        <p className="mt-1 text-muted">
          Each stat (goals per 90, pass accuracy, tackles per 90…) becomes a percentile among players in the same position with {MIN_MINUTES}+ minutes:
          &ldquo;better than 80% of midfielders&rdquo;. Stats are grouped into categories, and each position weighs the categories differently:
        </p>
        <ul className="mt-2 list-disc pl-5 text-sm text-muted">
          {POSITIONS.map(({ key, plural }) => (
            <li key={key}>
              {plural}:{" "}
              {(Object.entries(POSITION_WEIGHTS[key]) as [CategoryKey, number][]).map(([c, w]) => `${CATEGORY_LABELS[c]} ${Math.round(w * 100)}%`).join(", ")}
            </li>
          ))}
        </ul>
        <h3 className="mt-4 font-semibold">Impact: results with you on the pitch</h3>
        <p className="mt-1 text-muted">
          Compares the team&apos;s points and goal difference per match while the player is on the pitch with the rest of the time, sharing each match out by minutes played.
          It&apos;s an approximation: we know the final score, not when the goals came.
        </p>
        <h3 className="mt-4 font-semibold">Small samples</h3>
        <p className="mt-1 text-muted">
          Every score starts with {PRIOR_MINUTES} minutes of &ldquo;average&rdquo; (50): score = (minutes × raw + {PRIOR_MINUTES} × 50) ÷ (minutes + {PRIOR_MINUTES}).
          A hot streak over a few matches can&apos;t top the chart; a full season barely moves.
        </p>
      </section>
    </>
  );
}
