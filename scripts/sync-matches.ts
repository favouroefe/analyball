// Sync every player's stats in every finished match: API-Football → Supabase, match by match.
// Run with:  npm run sync:matches                      (resumes where the last run stopped)
//            npm run sync:matches -- --max-matches 3   (stop after 3 matches: a cheap test)
//            npm run sync:matches -- --restart         (ignore earlier progress, start at match 1)
//
// Needs npm run sync:fixtures first (it walks the stored finished matches, oldest first).
// 1 request per match: a 380-match season takes ~5 days on the free plan (100 requests/day).
// Paced to stay under 10 requests/minute; stops on its own while RESERVE requests are still
// left today. Progress ("N matches done") is stored after each match is SAVED, so stopping at
// any moment (even Ctrl+C) loses nothing: the next run continues from the next match.
// Writes with the SECRET key, so it only ever runs on your computer or a server. Never prints keys.

import { createClient } from "@supabase/supabase-js";
import { createApiFootballClient } from "../src/lib/providers/apiFootball/client.ts";
import { createApiFootballProvider } from "../src/lib/providers/apiFootball/provider.ts";
import { withRequestCounter } from "../src/lib/providers/apiFootball/requestCounter.ts";
import { ProviderError } from "../src/lib/providers/errors.ts";
import type { CompetitionKey, Season } from "../src/lib/providers/types.ts";
import { loadSyncMatches } from "../src/lib/db/loadSyncMatches.ts";
import { savePlayerMatchStats } from "../src/lib/db/savePlayerMatchStats.ts";
import { findPreviousRun, finishRun, markProgress, resumeFrom, startRun } from "../src/lib/db/syncRuns.ts";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON: Season = 2024;
const PACE_MS = 7_000; // ≥ 7 s between requests ≈ 8.5/minute, under the 10/minute limit
const RESERVE = 10; // leave this many of today's requests for other jobs and checks

// ── Arguments ───────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const restart = args.includes("--restart");
const maxIndex = args.indexOf("--max-matches");
const maxMatches = maxIndex === -1 ? null : Number(args[maxIndex + 1]);
if (maxMatches !== null && (!Number.isInteger(maxMatches) || maxMatches < 1)) {
  console.error("✗ --max-matches needs a whole number ≥ 1, e.g. --max-matches 3");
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
const matches = await loadSyncMatches(db, COMPETITION, SEASON);
if (matches.length === 0) {
  console.error(`✗ No finished matches stored for ${COMPETITION} ${SEASON}. Run npm run sync:fixtures first.`);
  process.exit(1);
}

// Note: progress is "N of TOTAL". During a live season TOTAL grows as matches finish, and
// resumeFrom then starts over (safe, but wasteful). Fine for 2024, a finished season.
const previous = restart ? null : await findPreviousRun(db, "match-players", COMPETITION, SEASON);
const startAt = resumeFrom(previous, matches.length); // counted from 1
console.log(
  startAt === 1
    ? `Starting ${COMPETITION} ${SEASON} match stats: ${matches.length} matches${restart ? " (--restart)" : ""}`
    : `Resuming ${COMPETITION} ${SEASON} match stats at match ${startAt} of ${matches.length}`,
);

const runId = await startRun(
  db,
  "match-players",
  COMPETITION,
  SEASON,
  startAt > 1 ? { done: startAt - 1, total: matches.length } : null,
);
const notes: string[] = [];
let rowsSaved = 0;
let matchesThisRun = 0;
let lastRequestAt = 0;
let current = startAt;

try {
  let stopReason: string | null = null;

  for (; current <= matches.length; current++) {
    if (maxMatches !== null && matchesThisRun >= maxMatches) {
      stopReason = `reached --max-matches ${maxMatches}`;
      break;
    }
    const remaining = counted.lastQuota()?.dailyRemaining ?? null;
    if (remaining !== null && remaining <= RESERVE) {
      stopReason = `only ${remaining} requests left today (keeping ${RESERVE} in reserve)`;
      break;
    }

    const wait = lastRequestAt + PACE_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();

    const match = matches[current - 1];
    const result = await provider.getMatchPlayers(match.providerId);
    const saved = await savePlayerMatchStats(db, match, result);
    rowsSaved += saved;
    for (const warning of result.warnings) notes.push(`Match ${match.providerId}: ${warning}`);

    // Saved FIRST, now mark the match done (never the other way round).
    await markProgress(db, runId, { done: current, total: matches.length, rowsSaved, ...usage() });
    matchesThisRun++;
    console.log(
      `✓ Match ${current}/${matches.length} (${match.kickoff.slice(0, 10)}): ${saved} players, ` +
        `${result.skipped} skipped${result.warnings.length ? `, ${result.warnings.length} warning(s)` : ""} · ` +
        `${usage().quotaRemaining ?? "?"} requests left today`,
    );
  }

  for (const note of notes) console.log(`  ! ${note}`);
  await finishRun(db, runId, { ...usage(), rowsSaved, notes, stopped: stopReason !== null });
  if (stopReason !== null) {
    console.log(`■ Stopped before match ${current}: ${stopReason}. Run again to continue from there.`);
  } else {
    console.log("✓ All matches done.");
  }
  console.log(`  Logged as sync run #${runId}: ${usage().requestsUsed} request(s), ${rowsSaved} rows saved`);
} catch (error) {
  const message =
    error instanceof ProviderError
      ? `Provider error (${error.kind}): ${error.message}`
      : error instanceof Error
        ? error.message
        : "Unknown error";
  console.error(`✗ Match ${current}: ${message}`);
  console.error(`  Progress is kept: the next run starts at match ${current}.`);
  for (const note of notes) console.log(`  ! ${note}`);
  await finishRun(db, runId, { ...usage(), rowsSaved, notes, error: message }).catch((logError: unknown) =>
    console.error(`✗ Could not record the failure in sync_runs: ${logError instanceof Error ? logError.message : logError}`),
  );
  process.exit(1);
}
