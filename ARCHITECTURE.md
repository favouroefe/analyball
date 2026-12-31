# ARCHITECTURE.md

> **Status:** sections describing built code (Phases 1–4) are current; "Proposed structure" and anything marked later/draft is still a proposal. Revise as decisions are made.

## Big picture
```
Browser (React UI, Tailwind)
   │  requests pages / calls our own API routes
   ▼
Next.js server (Route Handlers + Server Components)  ← secrets live here only
   │                         │
   ▼                         ▼
Provider layer           Database layer
(API-Football client)    (Supabase / PostgreSQL)
```
- **React** builds the UI from components. **Next.js** adds routing, server-side code and API routes. **TypeScript** adds types so mistakes are caught early.
- **Server vs client code.** Server code runs on our server and can read `.env.local`. Client code is shipped to the browser, where anyone can read it, so it must never hold secrets.
- **Data flow (planned):** a server job fetches from API-Football → validates the response → stores in PostgreSQL with an `updated_at` timestamp → the UI reads from our database, not directly from the provider. This saves request quota and lets us swap providers.
- **Supabase** hosts PostgreSQL and authentication. **Vercel** deploys the app; production secrets go into Vercel's settings.

## Proposed structure
```
analyball/
├─ CLAUDE.md  README.md  LEARNING.md  ARCHITECTURE.md  TODO.md
├─ .gitignore  .env.example        (.env.local exists locally only)
├─ src/
│  ├─ app/            pages and API routes (Next.js App Router)
│  ├─ components/     reusable UI pieces
│  ├─ lib/
│  │  ├─ providers/   API-Football client behind a provider interface
│  │  ├─ db/          database access
│  │  ├─ analytics/   pure functions: ratings, team form (easy to test)
│  │  └─ validation/  checks for external data
│  └─ types/          shared TypeScript types
├─ tests/
└─ supabase/          SQL migrations (later)
```
Rule: **UI shows data, `lib/analytics` calculates, `lib/providers` fetches.** Keeping these apart makes testing easy and lets us change one part without breaking others.

## Current code (Phase 2)
- `src/types/football.ts`: shared types (`Team`, `TeamRecord`, `StandingsRow`, `Player`, `MatchResult`, `DataSource`). `DataSource.kind` is `"sample" | "live"` so the UI can always label sample data.
- `src/data/sample/league.ts`: fictional sample league. Will be replaced by provider/database data with the same types.
- `src/lib/analytics/`: `per90`, `buildStandings` (3/1/0 points; tie-breaks points → GD → GF → id), `summariseLeague`, `rankScorersPer90` (min-minutes threshold).
- `src/components/`: presentational Server Components that receive data via props, with no fetching or maths.
- `src/app/page.tsx`: wires data → analytics → components.
- Design tokens: `src/app/globals.css` (`@theme`), fonts in `layout.tsx`.

## Database (Phase 4)
Supabase project (free plan), one per developer account; both computers use the same project and keys. Schema changes are SQL files in `supabase/migrations/`, run by hand in the dashboard's SQL Editor (no Supabase CLI or GitHub integration yet). Never edit a migration that has run.

**Built (migration 1):**
- `teams`: `id` (ours, identity), `api_football_id` (unique lookup), `name`.
- `standings`: primary key `(competition, season, team_id)`, `team_id → teams.id`. Stored: position, won, drawn, lost, goals_for, goals_against, points (not derived: deductions exist), form (text, oldest first, `^[WDL]{0,5}$`), updated_at. **Generated** by Postgres: `played`, `goal_difference`. Check constraints mirror the mapper's validation.
- Security: `anon`/`authenticated` are granted `select` only, and RLS is on with read-only policies. The secret key (`service_role`) bypasses RLS and is used only by server-side sync code. `npm run db:status` verifies the keys, the tables, and that the publishable key **cannot write**.

**Data flow:** `npm run sync:standings` → `footballData`-style provider (1 request) → `src/lib/db/standingsRows.ts` (pure conversion, tested) → `src/lib/db/saveStandings.ts` (upsert teams, read back our ids, upsert standings). Idempotent: re-running updates the same rows. Scripts build their own client/provider because `server.ts` imports `server-only`, which plain Node can't load.

**Read path (pages):** `src/lib/db/server.ts` (server-only) creates `readDb` with the **publishable** key and exports `getLeagueTable(competition, season)`, a `"use cache"` function with `cacheLife("hours")` (revalidate 1 h, expire 1 day; the build shows this per route). It returns `{ ok: true, standings }` or `{ ok: false, reason }` instead of throwing, because errors thrown inside `use cache` lose their message in production. `loadStandings.ts` runs the query (`teams(name)` = the join) and `fromStandingsSelect` validates the rows into a `StandingsResult`, the same shape the provider returns. The dashboard shows the live view (real table + stats derived from it, attributed to API-Football) or, on any failure or before the first sync, the fictional sample league with its notice. Real and sample data never share a page.

**Sync log:** `sync_runs` (migration 2) records every sync: job, competition, season, `status` (running → succeeded/failed), start/finish times, `requests_used`, `quota_remaining`, `rows_saved`, and a short `error`. Check constraints tie `status` to `finished_at` and `error`. It is private: privileges revoked from `anon`/`authenticated` and RLS on with no policies, so only the secret key can use it. Scripts wrap the API client with `withRequestCounter` (`apiFootball/requestCounter.ts`), which counts every call, failed ones included, and remembers the last quota header. `src/lib/db/syncRuns.ts` provides `startRun`/`finishRun`. A row left `running` means the process died mid-sync.

**Resumable syncs (migrations 4–5):** `sync_runs` also has `status = 'stopped'` (halted on purpose, resumable), `progress_done` / `progress_total` (units finished, e.g. teams or matches, counted from 1 in a fixed order) and `notes` (warnings worth keeping). `markProgress` is called only **after** a unit's rows are saved, so a crash means a unit is redone (harmless: upserts), never skipped. `resumeFrom(previous, total)` (tested) picks the start: after a stopped/failed/killed run, continue at `done + 1`; after a success, or if the total differs (progress counted something else), start at 1. Scripts pace requests (≥ 7 s apart) and stop while 10 of the day's requests remain.

**Players (migration 3):** `players` (`api_football_id` unique, name, nationality, birth_date; no photo, height or birthplace: data minimisation). `player_season_stats` (key `(player_id, competition, season, team_id)`) was filled by `npm run sync:players` team by team, but is **approximate and unused**: the free plan caps `/players` at 3 pages (six clubs have more) and the provider copied some players' seasons to a second club. Kept until the user decides.

**Matches (migration 6):**
- `matches`: `api_football_id` unique, competition, season, matchweek, kickoff (`timestamptz`), `status` (`scheduled | live | finished | postponed | cancelled`), home/away team ids, home/away goals (null until played; a check makes a finished match require both). **No result column:** W/D/L is derived from the goals.
- `player_match_stats`: one row per player who played (`minutes > 0`). Key `(match_id, player_id)`, so one player can't appear for both teams in a match; `team_id` is a plain column. `started` (boolean), position, and 27 nullable counts (null = the provider didn't say, not 0). `passes_completed` comes from the provider's `passes.accuracy`, which in this endpoint is a count sent as a string. Part ≤ whole checks (shots on target ≤ shots, etc.). Index on `player_id` for "all of a player's matches", because the key starts with `match_id`.
- **Season totals are calculated** from these rows (a view, to be written), never stored, so they can't disagree with the matches.

**Match data flow:** `npm run sync:fixtures` (1 request: `/fixtures?league&season`, `apiFootball/fixtures.ts` maps provider status codes to our statuses and skips anything unusable with a warning) → `db/matchRows.ts` → `db/saveMatches.ts` (upsert). Then `npm run sync:matches` walks the stored finished matches (`db/loadSyncMatches.ts`: by kickoff, then provider id, for a stable resume order), one request each (`/fixtures/players?fixture`, `apiFootball/matchPlayers.ts`) → `db/savePlayerMatchStats.ts`: adds unseen players **by name only** (`ignoreDuplicates`, so nationality/birth date are never wiped), then upserts the stats. `db/playerMatchRows.ts` refuses the whole match if a player's team isn't one of the two playing. The mapper notes a team without exactly 11 starters. Mappers share field checks from `apiFootball/readers.ts` (`createReaders("Fixtures")` prefixes each error with the mapper's name).

**Reconciliation (how we know the data is right):** compare against totals we already trust. Per team side in a match: players' goals = the score, except own goals (so never more); minutes ≈ 990 plus stoppage time. Season stats failed this check; per-match stats pass it (98 matches checked, 2026-12-30).

**Later:** a season-totals view, team match stats if needed. Real data and sample data kept clearly separate.

## Scores (Phase 6)
Both are 0–100, computed on read from the season totals (nothing stored), in pure tested functions.
- **Rating** (`analytics/rating.ts`): peers = same position with 450+ minutes. Each metric (per 90 or a success rate; rates need minimum attempts) becomes a percentile rank among peers; lower-is-better metrics are flipped. Category score = mean of its metric percentiles; rating = position-weighted mean of categories (weights in `POSITION_WEIGHTS`, renormalised over categories with data). Then shrunk towards 50: `(minutes × raw + 900 × 50) / (minutes + 900)`, so small samples can't top the table.
- **Impact** (`analytics/impact.ts`): for the player's main club, team points and goal difference per match with them on the pitch vs without (weighted by share of 90 minutes; "without" is pulled towards the team average). Both differences become percentiles across all positions, averaged, then shrunk the same way.
- `db/loadScores.ts` loads totals, finished synced matches and appearances; `server.ts` caches `getPlayerScores` for an hour. Shown on `/rankings`, `/players` and profiles.

## Open decisions

## Decided
- **Data source (2026-12-25):** API-Football **free plan**, **Premier League** (league id 39), **season 2024** (= 2024/25; API-Football names seasons by start year). Free plan (**verified 2026-12-25** via the dashboard FAQ and a live `npm run api:status`): 100 requests/day, 10/min, quota resets at midnight UTC, all endpoints, limited seasons; **PL season 2024 confirmed accessible** (20-team table returned). Going over the per-minute limit returns an API error, and big spikes can get the key blocked by their firewall, so syncs must pace themselves (≤ 1 request per ~7 s). The FAQ says `/status` doesn't count toward the quota, but the remaining-quota header disagreed once, so budget as if every call counts. Only one free account is allowed per person: use the **same key on both computers**. Logos/images in responses carry no rights (clubs/leagues own them), so don't display badges until the Terms are checked. Strategy: one-time backfill into our database, then the app reads only from the DB. Full-season backfill ≈ 420 requests (standings 1, season player stats ~30–40 pages, per-match player stats 380) ≈ 5 days of quota, so the sync must be resumable. Upgrade to Pro (~$19/mo, unverified) later for the current season; the provider module isolates this.
- **Per-match player stats instead of season stats (user decision, 2026-12-29).** Free-plan limits found while syncing: `/players` refuses `page` > 3 ("Free plans are limited to a maximum value of 3 for the Page parameter"), so the league-wide query (57 pages) is impossible and per-team queries miss players at six clubs; per-team responses sometimes duplicate a player's season at a second club. `/fixtures` returns a whole season (380) in one unpaged request; `/fixtures/players?fixture=ID` returns both teams' players for one match, one request each. Full backfill: 1 + 380 requests ≈ 5 days of quota.
- API-Football auth: header `x-apisports-key` (the key only works in a header, never in the URL), base URL `https://v3.football.api-sports.io`. Key in `.env.local` as `FOOTBALL_API_KEY`, server-only.
- **Provider module (Phase 3):** `src/lib/providers/apiFootball/client.ts` is a pure client (`createApiFootballClient({ apiKey, fetchFn })`, so tests inject a fake fetch). It treats HTTP-200 responses with a non-empty `errors` field as failures and throws `ApiFootballError` with a `kind` (`missing-key | network | http | api | invalid-response`). It reads quota headers, and `getStatus()` drops personal account fields. `server.ts` is the app's entry point: `import "server-only"` makes any Client Component import a build error. `scripts/api-status.ts` (`npm run api:status`) checks the key and season access from plain Node, so provider files use relative `.ts` imports (the `@/` alias works only for `import type`). `standings.ts` (`mapStandings`) is the adapter. It validates the raw response, maps it to `StandingsRow[]` plus `{ id, name }` teams (no three-letter codes: standings don't include them, so they'll come from `/teams`), enforces W+D+L = played and GF−GA = GD, and supports single-table leagues only. API-Football's `form` string is **newest first** (verified against real fixtures); we store oldest first. Real responses are cached in `.cache/` (git-ignored) by `npm run api:standings`; committed tests use hand-written fictional data in the API's shape.
- **Provider contract (Phase 3):** the app depends on `FootballDataProvider` (`src/lib/providers/types.ts`), never on API-Football directly. Callers use our own competition keys (`"premier-league"`), and seasons are start years (2024 = 2024/25). Results include a `DataSource` (`kind: "live"`, label, `updatedAt`), so data is always labelled with where and when it came from. Failures are `ProviderError` with a `kind` (`ApiFootballError` is a subclass). `apiFootball/provider.ts` implements the contract and maps keys to API-Football league ids. Server code imports `footballData` from `apiFootball/server.ts` (server-only). Pages won't call it directly: the Phase 4 sync will call it and store results, and pages read the DB.
- **App Router** (Next.js 16.5, React 19.3, TypeScript, Tailwind 4, ESLint), `src/` directory, `@/*` import alias for `src/*`.
- Test framework (likely Vitest).
