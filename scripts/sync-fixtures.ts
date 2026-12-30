// Sync the season's matches (fixtures and results): API-Football → Supabase, logged in sync_runs.
// Run with:  npm run sync:fixtures
//
// Uses 1 API-Football request. Safe to re-run (upserts): later runs fill in new scores.
// Needs the teams from npm run sync:standings. Writes with the SECRET key. Never prints keys.

import { createClient } from "@supabase/supabase-js";
import { createApiFootballClient } from "../src/lib/providers/apiFootball/client.ts";
import { createApiFootballProvider } from "../src/lib/providers/apiFootball/provider.ts";
import { withRequestCounter } from "../src/lib/providers/apiFootball/requestCounter.ts";
import { ProviderError } from "../src/lib/providers/errors.ts";
import type { CompetitionKey, Season } from "../src/lib/providers/types.ts";
import { saveMatches } from "../src/lib/db/saveMatches.ts";
import { finishRun, startRun } from "../src/lib/db/syncRuns.ts";

const COMPETITION: CompetitionKey = "premier-league";
const SEASON: Season = 2024;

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

const runId = await startRun(db, "fixtures", COMPETITION, SEASON);
try {
  console.log(`Fetching ${COMPETITION} ${SEASON} matches from ${provider.id} (1 request)…`);
  const result = await provider.getMatches(COMPETITION, SEASON);
  const byStatus = Object.entries(
    result.matches.reduce<Record<string, number>>((counts, m) => ({ ...counts, [m.status]: (counts[m.status] ?? 0) + 1 }), {}),
  )
    .map(([status, n]) => `${n} ${status}`)
    .join(", ");
  console.log(`✓ Fetched and validated ${result.matches.length} matches (${byStatus || "none"}), skipped ${result.skipped}`);
  for (const warning of result.warnings) console.log(`  ! ${warning}`);

  const saved = await saveMatches(db, COMPETITION, SEASON, result);
  await finishRun(db, runId, { ...usage(), rowsSaved: saved, notes: result.warnings });
  console.log(`✓ Saved ${saved} matches`);
  console.log(`  Logged as sync run #${runId}: ${usage().requestsUsed} request(s), ${usage().quotaRemaining ?? "?"} left today`);
} catch (error) {
  const message =
    error instanceof ProviderError
      ? `Provider error (${error.kind}): ${error.message}`
      : error instanceof Error
        ? error.message
        : "Unknown error";
  console.error(`✗ ${message}`);
  await finishRun(db, runId, { ...usage(), error: message }).catch((logError: unknown) =>
    console.error(`✗ Could not record the failure in sync_runs: ${logError instanceof Error ? logError.message : logError}`),
  );
  process.exit(1);
}
