// The app's database entry point (server-only).
// `import "server-only"` turns any import from a Client Component into a build error.
//
// This is the READ client: it uses the publishable key, so Row Level Security limits it
// to reading. The secret key is used only by the sync script, never by the app.

import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";
import { loadStandings } from "@/lib/db/loadStandings";
import type { CompetitionKey, Season, StandingsResult } from "@/lib/providers/types";

function createReadClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  // Not configured (e.g. a fresh clone without .env.local): callers fall back to sample data.
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const readDb = createReadClient();

/**
 * A result instead of a thrown error: errors thrown inside a "use cache" function lose
 * their message in production, so expected failures are returned as values (Next.js docs).
 */
export type LeagueTableResult = { ok: true; standings: StandingsResult } | { ok: false; reason: string };

/**
 * The league table for pages. Cached for about an hour ("hours" profile: refreshed in the
 * background after 1 hour), so visitors never trigger a database query each, let alone an API call.
 */
export async function getLeagueTable(competition: CompetitionKey, season: Season): Promise<LeagueTableResult> {
  "use cache";
  cacheLife("hours");

  if (!readDb) return { ok: false, reason: "Supabase is not configured in .env.local" };
  try {
    const standings = await loadStandings(readDb, competition, season);
    if (standings) return { ok: true, standings };
    return { ok: false, reason: `No ${competition} ${season} standings synced yet (npm run sync:standings)` };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    console.error(`[db] Reading the league table failed, showing sample data: ${reason}`);
    return { ok: false, reason };
  }
}
