// Check your API-Football key, plan and season access.
// Run with:  npm run api:status
//
// Uses 1 request from your daily quota: /status is free (per the API-Football FAQ),
// the standings call counts. Never prints the key or personal account details.

import { ApiFootballError, createApiFootballClient } from "../src/lib/providers/apiFootball/client.ts";

const LEAGUE_ID = 39; // Premier League
const SEASON = 2024; // 2024/25 (API-Football names seasons by start year)

const client = createApiFootballClient({ apiKey: process.env.FOOTBALL_API_KEY });

function countStandingsTeams(data: unknown): number {
  // Expected: [{ league: { standings: [[ ...teams ]] } }]
  if (!Array.isArray(data)) return 0;
  const league = (data[0] as { league?: { standings?: unknown[][] } } | undefined)?.league;
  const table = league?.standings?.[0];
  return Array.isArray(table) ? table.length : 0;
}

try {
  const { data: status } = await client.getStatus();
  console.log(`Plan:            ${status.plan} (${status.active ? "active" : "inactive"})`);
  console.log(`Requests today:  ${status.requestsToday} / ${status.dailyLimit}`);
  if (status.subscriptionEnds) console.log(`Subscription to: ${status.subscriptionEnds.slice(0, 10)}`);

  const { data, quota } = await client.get("/standings", { league: LEAGUE_ID, season: SEASON });
  const teams = countStandingsTeams(data);
  console.log(
    teams > 0
      ? `Season ${SEASON} access: OK (${teams} teams in the Premier League table)`
      : `Season ${SEASON} access: request succeeded but returned no table`,
  );
  if (quota.dailyRemaining !== null) console.log(`Remaining today: ${quota.dailyRemaining}`);
} catch (error) {
  if (error instanceof ApiFootballError) {
    console.error(`API-Football check failed [${error.kind}]: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
