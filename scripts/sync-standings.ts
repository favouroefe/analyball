// Sync Premier League standings: API-Football → Supabase.
// Run with:  npm run sync:standings
//
// Uses 1 API-Football request. Safe to re-run (upserts). Writes with the SECRET key,
// so it only ever runs on your computer or a server, never in the browser.
// Never prints keys.

import { createClient } from "@supabase/supabase-js";
import { createApiFootballClient } from "../src/lib/providers/apiFootball/client.ts";
import { createApiFootballProvider } from "../src/lib/providers/apiFootball/provider.ts";
import { ProviderError } from "../src/lib/providers/errors.ts";
import type { CompetitionKey, Season } from "../src/lib/providers/types.ts";
import { saveStandings } from "../src/lib/db/saveStandings.ts";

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
const provider = createApiFootballProvider(createApiFootballClient({ apiKey: process.env.FOOTBALL_API_KEY }));

try {
  console.log(`Fetching ${COMPETITION} ${SEASON} from ${provider.id} (1 request)…`);
  const result = await provider.getStandings(COMPETITION, SEASON);
  console.log(`✓ Fetched and validated ${result.rows.length} rows`);

  const saved = await saveStandings(db, COMPETITION, SEASON, result);
  console.log(`✓ Saved ${saved.teams} teams and ${saved.rows} standings rows (updated_at ${result.source.updatedAt})`);
} catch (error) {
  if (error instanceof ProviderError) console.error(`✗ Provider error (${error.kind}): ${error.message}`);
  else console.error(`✗ ${error instanceof Error ? error.message : "Unknown error"}`);
  process.exit(1);
}
