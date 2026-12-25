// Fetch Premier League 2024 standings into a local cache and print the mapped table.
// Run with:  npm run api:standings            (uses the cache if it exists: 0 requests)
//            npm run api:standings -- --refresh   (re-fetch: 1 request)
//
// The cache lives in .cache/ (git-ignored): real API data stays on this computer.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { ApiFootballError, createApiFootballClient } from "../src/lib/providers/apiFootball/client.ts";
import { mapStandings } from "../src/lib/providers/apiFootball/standings.ts";

const LEAGUE_ID = 39; // Premier League
const SEASON = 2024; // 2024/25
const CACHE_FILE = `.cache/api-football/standings-${LEAGUE_ID}-${SEASON}.json`;

async function loadRaw(refresh: boolean): Promise<unknown> {
  if (!refresh && existsSync(CACHE_FILE)) {
    console.log(`Using cached response: ${CACHE_FILE} (0 requests)`);
    return JSON.parse(readFileSync(CACHE_FILE, "utf8"));
  }
  const client = createApiFootballClient({ apiKey: process.env.FOOTBALL_API_KEY });
  const { data, quota } = await client.get("/standings", { league: LEAGUE_ID, season: SEASON });
  mkdirSync(dirname(CACHE_FILE), { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2));
  console.log(`Fetched and cached: ${CACHE_FILE} (remaining today: ${quota.dailyRemaining ?? "?"})`);
  return data;
}

try {
  const raw = await loadRaw(process.argv.includes("--refresh"));
  const { teams, rows } = mapStandings(raw);
  const nameOf = new Map(teams.map((team) => [team.id, team.name]));

  console.log("\nPos  Team                       P   W   D   L   GF  GA   GD  Pts  Form (oldest first)");
  for (const row of rows) {
    const cells = [row.played, row.won, row.drawn, row.lost, row.goalsFor, row.goalsAgainst]
      .map((n) => String(n).padStart(3))
      .join(" ");
    const gd = (row.goalDifference > 0 ? "+" : "") + row.goalDifference;
    console.log(
      `${String(row.position).padStart(3)}  ${(nameOf.get(row.teamId) ?? row.teamId).padEnd(24)} ${cells} ${gd.padStart(4)} ${String(row.points).padStart(4)}  ${row.form.join("")}`,
    );
  }
} catch (error) {
  if (error instanceof ApiFootballError) {
    console.error(`Standings check failed [${error.kind}]: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
