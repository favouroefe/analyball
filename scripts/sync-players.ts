// Sync Premier League players and their season stats: API-Football → Supabase, team by team.
// Run with:  npm run sync:players                     (resumes where the last run stopped)
//            npm run sync:players -- --max-teams 2     (stop after 2 teams: a cheap test)
//            npm run sync:players -- --restart         (ignore earlier progress, start at team 1)
//
// Why team by team: the free API plan only serves pages 1-3 of /players, so asking for the
// whole league (57 pages) is impossible. Per team, most clubs fit in 3 pages of 20 players.
// A team with more pages is synced as far as the plan allows and noted in sync_runs.notes.
//
// Up to 3 requests per team, 20 teams. Paced to stay under 10 requests/minute; stops on its
// own while RESERVE requests are still left today. Progress ("N teams done") is stored after
// each team's players are SAVED, so stopping at any moment (even Ctrl+C) loses nothing:
// the next run continues from the next team (a half-done team is redone: harmless, upserts).
// Writes with the SECRET key, so it only ever runs on your computer or a server. Never prints keys.

import { createClient } from "@supabase/supabase-js";
import { createApiFootballClient } from "../src/lib/providers/apiFootball/client.ts";
import { createApiFootballProvider } from "../src/lib/providers/apiFootball/provider.ts";
import { withRequestCounter } from "../src/lib/providers/apiFootball/requestCounter.ts";
import { ProviderError } from "../src/lib/providers/errors.ts";
import type { CompetitionKey, Season } from "../src/lib/providers/types.ts";
import { loadSyncTeams } from "../src/lib/db/loadSyncTeams.ts";
import { savePlayersPage } from "../src/lib/db/savePlayers.ts";
import { findPreviousRun, finishRun, markProgress, resumeFrom, startRun } from "../src/lib/db/syncRuns.ts";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON: Season = 2024;
const PACE_MS = 7_000; // ≥ 7 s between requests ≈ 8.5/minute, under the 10/minute limit
const RESERVE = 10; // leave this many of today's requests for other jobs and checks
const MAX_PAGES_PER_TEAM = 3; // the free plan refuses page 4 and above

// ── Arguments ───────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const restart = args.includes("--restart");
const maxTeamsIndex = args.indexOf("--max-teams");
const maxTeams = maxTeamsIndex === -1 ? null : Number(args[maxTeamsIndex + 1]);
if (maxTeams !== null && (!Number.isInteger(maxTeams) || maxTeams < 1)) {
  console.error("✗ --max-teams needs a whole number ≥ 1, e.g. --max-teams 2");
  process.exit(1);
}

// ── Clients ─────────────────────────────────────────────────────────────────
const url = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("✗ SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.local (run npm run db:status)");
  process.exit(1);
}

const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
const counted = withRequestCounter(createApiFootballClient({ apiKey: process.env.FOOTBALL_API_KEY }));
const provider = createApiFootballProvider(counted.client);

function usage() {
  return { requestsUsed: counted.requestsUsed(), quotaRemaining: counted.lastQuota()?.dailyRemaining ?? null };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ── Where to start ──────────────────────────────────────────────────────────
const teams = await loadSyncTeams(db, COMPETITION, SEASON);
if (teams.length === 0) {
  console.error(`✗ No teams stored for ${COMPETITION} ${SEASON}. Run npm run sync:standings first.`);
  process.exit(1);
}

const previous = restart ? null : await findPreviousRun(db, "players", COMPETITION, SEASON);
const startAt = resumeFrom(previous, teams.length); // counted from 1
console.log(
  startAt === 1
    ? `Starting ${COMPETITION} ${SEASON} players: ${teams.length} teams${restart ? " (--restart)" : ""}`
    : `Resuming ${COMPETITION} ${SEASON} players at team ${startAt} of ${teams.length}`,
);

const runId = await startRun(db, "players", COMPETITION, SEASON, startAt > 1 ? { done: startAt - 1, total: teams.length } : null);
const notes: string[] = [];
let rowsSaved = 0;
let teamsThisRun = 0;
let lastRequestAt = 0;
let current = startAt;

try {
  let stopReason: string | null = null;

  teamLoop: for (; current <= teams.length; current++) {
    if (maxTeams !== null && teamsThisRun >= maxTeams) {
      stopReason = `reached --max-teams ${maxTeams}`;
      break;
    }
    const team = teams[current - 1];
    let page = 1;
    let totalPages = 1;
    let teamRows = 0;

    while (page <= Math.min(totalPages, MAX_PAGES_PER_TEAM)) {
      const remaining = counted.lastQuota()?.dailyRemaining ?? null;
      if (remaining !== null && remaining <= RESERVE) {
        stopReason = `only ${remaining} requests left today (keeping ${RESERVE} in reserve)`;
        break teamLoop; // this team isn't marked done, so the next run redoes it from page 1
      }

      // Pacing: wait until PACE_MS has passed since the previous request started.
      const wait = lastRequestAt + PACE_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastRequestAt = Date.now();

      const result = await provider.getTeamPlayersPage(COMPETITION, SEASON, team.providerId, page);
      if (result.page !== page) throw new Error(`Asked for page ${page} but the API returned page ${result.page}`);

      const saved = await savePlayersPage(db, COMPETITION, SEASON, result);
      teamRows += saved.stats;
      rowsSaved += saved.stats;
      totalPages = result.totalPages;
      for (const warning of result.warnings) notes.push(`${team.name}: ${warning}`);
      page++;
    }

    if (totalPages > MAX_PAGES_PER_TEAM) {
      notes.push(
        `${team.name}: ${totalPages} pages of players, but the free plan serves only ${MAX_PAGES_PER_TEAM}; ` +
          `players after page ${MAX_PAGES_PER_TEAM} are missing`,
      );
    }

    // Saved FIRST, now mark the team done (never the other way round).
    await markProgress(db, runId, { done: current, total: teams.length, rowsSaved, ...usage() });
    teamsThisRun++;
    console.log(
      `✓ Team ${current}/${teams.length} ${team.name}: ${Math.min(totalPages, MAX_PAGES_PER_TEAM)} page(s), ` +
        `${teamRows} stats rows · ${usage().quotaRemaining ?? "?"} requests left today`,
    );
  }

  for (const note of notes) console.log(`  ! ${note}`);
  await finishRun(db, runId, { ...usage(), rowsSaved, notes, stopped: stopReason !== null });
  if (stopReason !== null) {
    console.log(`■ Stopped before team ${current}: ${stopReason}. Run again to continue from there.`);
  } else {
    console.log("✓ All teams done.");
  }
  console.log(`  Logged as sync run #${runId}: ${usage().requestsUsed} request(s), ${rowsSaved} stats rows saved`);
} catch (error) {
  const message =
    error instanceof ProviderError
      ? `Provider error (${error.kind}): ${error.message}`
      : error instanceof Error
        ? error.message
        : "Unknown error";
  console.error(`✗ Team ${current}: ${message}`);
  console.error(`  Progress is kept: the next run starts at team ${current}.`);
  await finishRun(db, runId, { ...usage(), rowsSaved, notes, error: message }).catch((logError: unknown) =>
    console.error(`✗ Could not record the failure in sync_runs: ${logError instanceof Error ? logError.message : logError}`),
  );
  process.exit(1);
}
