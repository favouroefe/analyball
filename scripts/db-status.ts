// Check that the Supabase URL and both keys in .env.local work.
// Run with:  npm run db:status
//
// Uses plain fetch (no Supabase library yet). Never prints the keys or the URL:
// it only reports what kind of key each one looks like and whether Supabase accepts it.

export {}; // marks this file as a module, so top-level await is allowed

type KeyKind ="publishable" | "secret" | "legacy JWT (anon/service_role)" | "unrecognised";

function keyKind(key: string): KeyKind {
  if (key.startsWith("sb_publishable_")) return "publishable";
  if (key.startsWith("sb_secret_")) return "secret";
  if (key.startsWith("eyJ")) return "legacy JWT (anon/service_role)";
  return "unrecognised";
}

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  if (!value) console.log(`✗ ${name} is missing or empty in .env.local`);
  return value || undefined;
}

// Ask Supabase a harmless question with the given key; returns the HTTP status.
async function statusWith(url: string, path: string, key: string, init: RequestInit = {}): Promise<number | string> {
  try {
    const res = await fetch(`${url}${path}`, { ...init, headers: { apikey: key, ...init.headers } });
    return res.status;
  } catch (error) {
    return `network error (${error instanceof Error ? error.message : "unknown"})`;
  }
}

function report(label: string, result: number | string): boolean {
  const ok = result === 200;
  const hint = result === 401 || result === 403 ? " (key rejected: check you copied the whole key)" : "";
  console.log(`${ok ? "✓" : "✗"} ${label}: ${ok ? "accepted" : `failed, status ${result}${hint}`}`);
  return ok;
}

const url = readEnv("SUPABASE_URL")?.replace(/\/+$/, "");
const publishable = readEnv("SUPABASE_PUBLISHABLE_KEY");
const secret = readEnv("SUPABASE_SECRET_KEY");

if (!url || !publishable || !secret) process.exit(1);

if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) {
  console.log("✗ SUPABASE_URL should look like https://<project-ref>.supabase.co (no path after it)");
  process.exit(1);
}
console.log("✓ SUPABASE_URL looks valid");

const publishableKind = keyKind(publishable);
const secretKind = keyKind(secret);
console.log(`  SUPABASE_PUBLISHABLE_KEY looks like: ${publishableKind}`);
console.log(`  SUPABASE_SECRET_KEY looks like:      ${secretKind}`);
if (publishableKind === "secret") console.log("✗ The publishable slot holds a SECRET key. Swap them.");
if (secretKind === "publishable") console.log("✗ The secret slot holds a PUBLISHABLE key. Swap them.");

// Auth settings: any valid key may read these.
const publishableOk = report("Publishable key", await statusWith(url, "/auth/v1/settings", publishable));
// The REST API's schema listing: only a secret (or service_role) key may read it.
const secretOk = report("Secret key", await statusWith(url, "/rest/v1/", secret));

if (!publishableOk || !secretOk) process.exit(1);

// ── Tables (after migration 1 has been run in the SQL Editor) ────────────────
console.log("");
const tablesStatus = await statusWith(url, "/rest/v1/standings?select=team_id&limit=1", secret);
if (tablesStatus === 404) {
  console.log("… Tables not created yet: run supabase/migrations/*.sql in the SQL Editor, then re-run this.");
  process.exit(0);
}
const tablesOk = report("Tables exist (secret key can read standings)", tablesStatus);
const publicReadOk = report(
  "Publishable key can read standings",
  await statusWith(url, "/rest/v1/standings?select=team_id&limit=1", publishable),
);

// Security test: try to insert an EMPTY team with the publishable key. It must be refused.
// Even if security were broken, nothing is saved: an empty row breaks the NOT NULL rules.
const writeStatus = await statusWith(url, "/rest/v1/teams", publishable, {
  method: "POST",
  headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
  body: "{}",
});
const writeBlocked = writeStatus === 401 || writeStatus === 403;
console.log(
  writeBlocked
    ? "✓ Publishable key cannot write (refused, as it should be)"
    : `✗ SECURITY: publishable key was NOT refused (status ${writeStatus}). Check RLS before going further.`,
);

if (!tablesOk || !publicReadOk || !writeBlocked) process.exit(1);

// ── Sync log (after migration 2) ─────────────────────────────────────────────
console.log("");
const runsPath = "/rest/v1/sync_runs?select=job,status,started_at,requests_used,quota_remaining,progress_done,progress_total,notes&order=started_at.desc&limit=1";
let lastRun: unknown;
let runsStatus: number | string;
try {
  const res = await fetch(`${url}${runsPath}`, { headers: { apikey: secret } });
  runsStatus = res.status;
  if (res.ok) lastRun = ((await res.json()) as unknown[])[0];
} catch (error) {
  runsStatus = `network error (${error instanceof Error ? error.message : "unknown"})`;
}
if (runsStatus === 404) {
  console.log("… sync_runs not created yet: run migration 2 in the SQL Editor, then re-run this.");
  process.exit(0);
}
const runsOk = report("sync_runs exists (secret key can read it)", runsStatus);

// Private table: the publishable key must not be able to read it.
const runsPublic = await statusWith(url, "/rest/v1/sync_runs?select=id&limit=1", publishable);
const runsPrivate = runsPublic === 401 || runsPublic === 403;
console.log(
  runsPrivate
    ? "✓ Publishable key cannot read sync_runs (private, as it should be)"
    : `✗ SECURITY: publishable key could read sync_runs (status ${runsPublic}).`,
);

if (lastRun && typeof lastRun === "object") {
  const r = lastRun as Record<string, unknown>;
  const progress = typeof r.progress_total === "number" ? `, ${r.progress_done ?? 0}/${r.progress_total} done` : "";
  console.log(`  Last sync: ${r.job} ${r.status} at ${r.started_at}${progress}, ${r.requests_used} request(s), ${r.quota_remaining ?? "?"} left`);
  if (typeof r.notes === "string") for (const note of r.notes.split("\n")) console.log(`    ! ${note}`);
} else if (runsOk) {
  console.log("  No sync runs logged yet (npm run sync:standings)");
}

if (!runsOk || !runsPrivate) process.exit(1);

// ── Players (after migration 3) ──────────────────────────────────────────────
console.log("");

/** Row count from PostgREST's Content-Range header ("0-0/1234"), or the HTTP status if it failed. */
async function countRows(table: string, key: string): Promise<number | string> {
  try {
    const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
      headers: { apikey: key, Prefer: "count=exact" },
    });
    if (!res.ok) return res.status;
    const total = Number(res.headers.get("content-range")?.split("/")[1]);
    return Number.isInteger(total) ? total : "no count";
  } catch {
    return "network error";
  }
}

const playerCount = await countRows("players", secret);
if (playerCount === 404) {
  console.log("… players not created yet: run migration 3 in the SQL Editor, then re-run this.");
  process.exit(0);
}
const statsCount = await countRows("player_season_stats", publishable);
const playersOk = typeof playerCount === "number" && typeof statsCount === "number";
console.log(
  playersOk
    ? `✓ Player tables exist and are public to read: ${playerCount} players, ${statsCount} season-stats rows`
    : `✗ Player tables: players ${playerCount}, player_season_stats ${statsCount}`,
);

const playerWrite = await statusWith(url, "/rest/v1/players", publishable, {
  method: "POST",
  headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
  body: "{}",
});
const playerWriteBlocked = playerWrite === 401 || playerWrite === 403;
console.log(
  playerWriteBlocked
    ? "✓ Publishable key cannot write players (refused, as it should be)"
    : `✗ SECURITY: publishable key was NOT refused on players (status ${playerWrite}).`,
);

process.exit(playersOk && playerWriteBlocked ? 0 : 1);
