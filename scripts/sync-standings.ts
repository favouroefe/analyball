// Sync Premier League standings: API-Football → Supabase, logged in sync_runs.
// Run with:  npm run sync:standings
//
// Uses 1 API-Football request. Safe to re-run (upserts). Writes with the SECRET key,
// so it only ever runs on your computer or a server, never in the browser.
// Never prints keys.

import { createClient } from "@supabase/supabase-js";
import { createApiFootballClient } from "../src/lib/providers/apiFootball/client.ts";
import { createApiFootballProvider } from "../src/lib/providers/apiFootball/provider.ts";
import { withRequestCounter } from "../src/lib/providers/apiFootball/requestCounter.ts";
import { ProviderError } from "../src/lib/providers/errors.ts";
import type { CompetitionKey, Season } from "../src/lib/providers/types.ts";
import { saveStandings } from "../src/lib/db/saveStandings.ts";
import { finishRun, startRun } from "../src/lib/db/syncRuns.ts";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON: Season = 2024;

const url = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("✗ SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.local (run npm run db:status)");
  process.exit(1);
}

// A script has no user session to remember, so turn session storage off.
const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
const counted = withRequestCounter(createApiFootballClient({ apiKey: process.env.FOOTBALL_API_KEY }));
const provider = createApiFootballProvider(counted.client);

function usage() {
  return { requestsUsed: counted.requestsUsed(), quotaRemaining: counted.lastQuota()?.dailyRemaining ?? null };
}

const runId = await startRun(db, "standings", COMPETITION, SEASON);
try {
  console.log(`Fetching ${COMPETITION} ${SEASON} from ${provider.id} (1 request)…`);
  const result = await provider.getStandings(COMPETITION, SEASON);
  console.log(`✓ Fetched and validated ${result.rows.length} rows`);

  const saved = await saveStandings(db, COMPETITION, SEASON, result);
  await finishRun(db, runId, { ...usage(), rowsSaved: saved.rows });
  console.log(`✓ Saved ${saved.teams} teams and ${saved.rows} standings rows`);
  console.log(`  Logged as sync run #${runId}: ${usage().requestsUsed} request(s), ${usage().quotaRemaining ?? "?"} left today`);
} catch (error) {
  const message =
    error instanceof ProviderError
      ? `Provider error (${error.kind}): ${error.message}`
      : error instanceof Error
        ? error.message
        : "Unknown error";
  console.error(`✗ ${message}`);
  // Log the failure too; if even that fails, say so but keep the original error visible.
  await finishRun(db, runId, { ...usage(), error: message }).catch((logError: unknown) =>
    console.error(`✗ Could not record the failure in sync_runs: ${logError instanceof Error ? logError.message : logError}`),
  );
  process.exit(1);
}
