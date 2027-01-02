import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { CompareTable } from "@/components/CompareTable";
import { SiteHeader } from "@/components/SiteHeader";
import { compareRows, type CompareSide } from "@/lib/analytics/compare";
import { MIN_MINUTES } from "@/lib/analytics/rating";
import type { PlayerSeasonRow } from "@/lib/db/loadPlayers";
import type { PlayerScores } from "@/lib/db/loadScores";
import { combineTotals } from "@/lib/db/playerSeasonRows";
import { getPlayerScores } from "@/lib/db/server";
import { COMPETITION_NAMES, formatSeason, type CompetitionKey } from "@/lib/providers/types";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON = 2024;

export const metadata: Metadata = { title: "Compare players · Analyball" };

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <>
      <SiteHeader current="players" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <h1 className="font-display text-5xl font-bold uppercase tracking-tight sm:text-6xl">Compare players</h1>
        <Suspense fallback={<p className="mt-4 text-muted">Loading players…</p>}>
          {searchParams.then((params) => (
            <CompareView a={single(params.a)} b={single(params.b)} />
          ))}
        </Suspense>
      </main>
    </>
  );
}

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

interface PlayerPick {
  id: string;
  name: string;
  clubs: string;
  side: CompareSide;
}

/** One entry per player, all clubs this season combined. */
function playerPicks({ rows, ratings, impacts }: PlayerScores): Map<string, PlayerPick> {
  const byPlayer = new Map<string, PlayerSeasonRow[]>();
  for (const row of rows) byPlayer.set(row.playerId, [...(byPlayer.get(row.playerId) ?? []), row]);
  const picks = new Map<string, PlayerPick>();
  for (const [id, clubs] of byPlayer) {
    const total = combineTotals(clubs);
    picks.set(id, {
      id,
      name: clubs[0].player.name,
      clubs: clubs.map((c) => c.teamName).join(" / "),
      side: { ...total, rating: ratings[id], impact: impacts[id] },
    });
  }
  return picks;
}

const control =
  "h-10 w-full rounded-sm border border-line bg-stand px-3 text-sm text-chalk focus-visible:outline-2 focus-visible:outline-floodlight";

async function CompareView({ a, b }: { a: string; b: string }) {
  const scores = await getPlayerScores(COMPETITION, SEASON);
  if (!scores.ok || scores.scores.rows.length === 0) {
    return <p className="mt-4 max-w-prose text-muted">Player statistics aren&apos;t available right now.</p>;
  }

  const picks = playerPicks(scores.scores);
  const options = [...picks.values()].sort((x, y) => x.name.localeCompare(y.name));
  const left = picks.get(a);
  const right = picks.get(b);

  return (
    <>
      <p className="mt-2 text-muted">
        {COMPETITION_NAMES[COMPETITION]} {formatSeason(SEASON)} · all clubs this season combined · data: API-Football
      </p>

      <Form action="/compare" className="mt-8 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" aria-label="Choose two players">
        {(["a", "b"] as const).map((key, i) => (
          <label key={key} className="flex flex-col gap-1 text-xs uppercase tracking-wider text-muted">
            Player {i + 1}
            <select name={key} defaultValue={(key === "a" ? left : right)?.id ?? ""} className={control} required>
              <option value="" disabled>
                Choose a player
              </option>
              {options.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.clubs})
                </option>
              ))}
            </select>
          </label>
        ))}
        <button type="submit" className="h-10 rounded-sm bg-floodlight px-4 font-display text-sm font-bold uppercase tracking-wider text-floodlight-ink hover:brightness-110">
          Compare
        </button>
      </Form>

      {left && right ? (
        <section aria-label={`${left.name} compared with ${right.name}`} className="mt-12">
          <div className="mb-6 grid grid-cols-[1fr_auto_1fr] items-end gap-4 border-b border-line pb-4">
            <PlayerHeading pick={left} align="right" />
            <span className="font-display text-sm font-semibold uppercase tracking-wider text-muted">vs</span>
            <PlayerHeading pick={right} align="left" />
          </div>
          <CompareTable groups={compareRows(left.side, right.side)} nameA={left.name} nameB={right.name} />
          <p className="mt-6 max-w-prose text-sm text-muted">
            Ratings compare each player with their own position, so a defender&apos;s 60 and an attacker&apos;s 60 mean
            &ldquo;equally good at their own job&rdquo;. Scores need {MIN_MINUTES}+ minutes; per-90 numbers from few
            minutes can swing a lot.
          </p>
        </section>
      ) : (
        <p className="mt-8 text-muted">
          {a || b ? "One of those players wasn't found. " : ""}Pick two players to see them side by side.
        </p>
      )}
    </>
  );
}

function PlayerHeading({ pick, align }: { pick: PlayerPick; align: "left" | "right" }) {
  return (
    <div className={align === "right" ? "text-right" : "text-left"}>
      <Link href={`/players/${pick.id}`} className="font-display text-2xl font-bold uppercase leading-tight text-chalk hover:text-floodlight sm:text-3xl">
        {pick.name}
      </Link>
      <p className="mt-1 text-sm text-muted">
        {[pick.side.rating?.position, pick.clubs].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}
