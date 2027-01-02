# TODO.md

## Session handoff (read this first)
**Last updated:** 2026-12-30, Phase 4 match backfill in progress (machine 1; clone at `C:\Users\Fourt\Documents\analyball`).

> **⏰ DAILY until the backfill is done: run `npm run sync:matches` once a day** (any time after midnight UTC, when the 100-request quota resets). Each run does ~90 matches in ~11 minutes, then stops on its own. It resumes where the last run stopped, so a missed day only delays it.
> Progress: **290 / 380 matches** after 2027-01-02 (run #11; the quota was already spent that day). One more daily run should finish it.
> **At every session start, remind the user to do this** and ask for the output, until a run ends with "✓ All matches done." Then delete this box.

### State
- **Phase 1 COMPLETE.** PR #1 (`feature/nextjs-scaffold`) merged into `main` as `b1e862f`. Local `main` == `origin/main`. Branch `feature/nextjs-scaffold` still exists locally and on GitHub (safe to delete; user's choice).
- App: Next.js 16.5 + React 19.3 + TypeScript + Tailwind 4 + ESLint, App Router, `src/` dir, `@/*` alias. `page.tsx` is still the create-next-app starter page (heading changed to "Welcome to Analyball"). Title set in `layout.tsx`.
- Testing: Vitest 5 (`npm test` = watch mode, `npx vitest run` = once; config `vitest.config.mts`; tests in `src/**/*.test.ts`). `src/lib/analytics/per90.ts` + 5 passing tests (5th written by the user).
- `@types/node` is ^24 (matches Node 24; needed for Vitest's peer range). Don't use `npm --force`.
- Security: `.gitignore` + `.env.example` committed; `.env.local` ignored (verified with `git check-ignore`). Empty `.env.local` exists on machine 1 only. No API keys exist yet.
- Git identity: user now commits with their GitHub **noreply** email (from `9396d9b` on). Older commits `838290d` and `7b21bc3` show their personal Gmail; accepted, do NOT rewrite history.
- This handoff update itself may be uncommitted. Check `git status` at session start.

### Setting up the other computer
1. `git clone https://github.com/favouroefe/analyball.git` (or `git pull --ff-only` if already cloned).
2. `git config user.email "<GitHub noreply address>"` (per-machine setting).
3. If PowerShell says "running scripts is disabled": `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
4. `npm install` (node_modules isn't in Git), then `npm test` and `npm run dev` to confirm.
5. Create an empty `.env.local` and check `git check-ignore -v .env.local`. Add the API key later, typed by the user in their editor.

### State (2026-12-25)
- Phase 2 foundation merged (PR #2, `0d5bacc`). PR template added on main (`3121762`). Dashboard shows a fictional sample league.
- Phase 3 started on branch `feature/api-football-provider`. Research done; decisions recorded in ARCHITECTURE.md ("Decided"): free plan, Premier League (id 39), season 2024.
- API-Football client built and verified live (2026-12-25). Uncommitted on the branch.
- **Unverified:** API-Football terms on storing/displaying data (site blocks automated fetches). The user must read https://www.api-football.com/terms before any public deployment that shows API data. The FAQ says logos/images carry no rights, so no club badges for now.

### Exact next steps (Phase 3)
1. ~~Account + key~~ done on machine 1. **Other computer: copy the same key into its `.env.local` (one free account only, so never sign up again).**
2. ~~API-Football client~~ done (`src/lib/providers/apiFootball/`, 9 tests with fake fetch, `server-only` installed). Still to teach properly: async/await, HTTP status vs API errors, dependency injection (Level 1).
3. ~~Live check~~ done: `npm run api:status` reported Free plan active and PL 2024 accessible (20 teams). Limits recorded in ARCHITECTURE.md.
4. ~~Standings mapper~~ done (`standings.ts`, 11 tests on fictional API-shaped data; `npm run api:standings` maps the real cached 2024/25 table). Real API data is **not** committed (Terms unchecked); it lives in git-ignored `.cache/`.
5. ~~Provider interface~~ done: `src/lib/providers/types.ts` (`FootballDataProvider.getStandings(competition, season)`, our own `CompetitionKey` names, `StandingsResult` with a `DataSource`), `errors.ts` (`ProviderError`; `ApiFootballError` extends it), `apiFootball/provider.ts` (the implementation; the only place that maps "premier-league" → 39). Server code uses `footballData` from `apiFootball/server.ts`. 38 tests, build OK.
   Merged as PR #3 (`5db2f28`). **Phase 3 complete.**

### State (2026-12-26): Phase 4 on branch `feature/database`
- Supabase project created (free plan). Keys in `.env.local` as `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (placeholders in `.env.example`). **Other computer: copy the same three lines into its `.env.local`.**
- Migration 1 (`supabase/migrations/20261225120000_create_teams_and_standings.sql`) has been run in the SQL Editor. `npm run db:status`: all checks pass, including "publishable key cannot write".
- `@supabase/supabase-js` installed. `npm run sync:standings` saved the real 2024/25 table (20 teams, 20 rows); a second run proved it's idempotent. 47 tests.

### Exact next steps (Phase 4)
1. ~~Dashboard reads from Supabase~~ done: `getLeagueTable` (cached hourly) → live view; falls back to the labelled sample league if the DB is unconfigured, empty or failing (tested with a broken URL). The user wrote their first SQL join in the SQL Editor. 53 tests, build OK.
   **Next:** push `feature/database` and open PR #4. Before any public deploy: read the API-Football Terms (the live page now shows real API data).
   Merged as PR #4 (`e353e2c`).
2. ~~Sync log~~ done on branch `feature/sync-log` (2026-12-28): migration 2 (`sync_runs`, private: RLS on, no policies) has been run in the SQL Editor; `withRequestCounter` wraps the API client (counts failed calls too, remembers the quota header); `sync:standings` logs every run, including failures; `db:status` checks `sync_runs` is private and shows the last run. All checks pass, 56 tests.
3. ~~Players + season stats sync~~ done on branch `feature/player-sync` (2026-12-29), but its data turned out unreliable (see State below), so it was superseded by per-match stats.
4. ~~Matches + per-match player stats~~ built on `feature/player-sync` (2026-12-29/30): migrations 3–6 run; `sync:fixtures` saved all 380 matches; `sync:matches` has done 98/380 and reconciles with the real scores. 104 tests. **Uncommitted** until the user approves a commit.
5. ~~Phase 5 player profiles~~ built on `feature/player-profiles` (2026-12-31): migration 7 (`player_season_totals` view, `security_invoker`) has been run; `/players` (all player seasons) and `/players/[id]` (headline numbers, per-90 + accuracy rates, match log). Goals/assists null → 0 (provider quirk, verified by reconciliation). 117 tests, build OK.
6. ~~Phase 6 rating~~ built on `feature/rating` (2026-12-31): `analytics/rating.ts` (position percentile rating, shrunk towards 50 by minutes), `analytics/impact.ts` (team points/GD with vs without the player, percentile, shrunk), `db/loadScores.ts`, `/rankings` page, scores on profiles and `/players`. Attacker passing weight lowered to 0.05 (strikers were punished for low pass volume). Scores are bunched (~66 max) until the backfill finishes; impact is noisy mid-season. 125 tests, build OK.
7. ~~Phase 7 team form~~ built on `feature/team-form` (2026-12-31): `analytics/teamForm.ts` (team results, summary, rolling points per match, form table), `db/loadMatches.ts`, `/teams` (ranked by points in the last 6) and `/teams/[id]` (season numbers, rolling 5-match points chart, home/away, top-rated players, results). Uses the full fixtures table, so it covers all 380 matches already. 134 tests, build OK.
8. ~~Phase 8 discovery/comparison~~ built on `feature/discovery` (2026-12-31): `analytics/discovery.ts` (URL filters: name search ignoring accents, position, club, min minutes, sort) and `analytics/compare.ts` (two players side by side, better value marked, ties judged on displayed values). `/players` has a filter form (GET, so filtered views are shareable); new `/compare?a=&b=`; profiles link to it. Positions now come from the provider's listed position (player_season_stats), falling back to the most common per-match one: per-match data classed 26 wide forwards (e.g. Salah) as midfielders. So `player_season_stats` is now used: don't drop it. 144 tests, build OK.
   **Plan agreed 2026-12-31 (user wants speed, MVP by Sun 2027-01-03):** Fri rating (explain maths briefly first), Sat team form + discovery/compare, Sun deploy to Vercel (user reads API-Football Terms first).
6. **Older next steps:**
   - Commit `feature/player-sync` (with approval), push, open PR #7 (no "Generated with" line).
   - User exercise (pending): season-totals query (`count`, `sum`, `group by`, counting only `started = true`). Later turn it into a view in a new migration.
   - Keep running the daily match sync (box at the top). When it reaches 380/380, rerun the reconciliation check (team minutes ≈ 990+/match, players' goals ≤ score, gaps = own goals).
   - Then Phase 5 (player profiles) reads totals from the view.

### State (2026-12-30): players and matches on branch `feature/player-sync`
- **Season stats (migration 3, `sync:players`, team by team):** the free plan refuses `/players` page > 3, so the 57-page league query was impossible and the sync went team by team (≤ 3 pages each). Six clubs have 4–5 pages, so their later players are missing. The per-team responses also copied some players' seasons to a second club. Reconciling against the standings showed minutes from 77% (Man United) to 111% (Newcastle) of the real total. **`player_season_stats` holds this approximate data. Not used by any page. Ask the user before dropping the table or its rows.**
- **Per-match stats (migration 6):** `matches` (380 rows, all finished) and `player_match_stats` (one row per player who played, key `(match_id, player_id)`). Reconciliation on the first 98 matches: 190/196 team sides' player goals equal the score exactly, 6 are lower (own goals), none higher; minutes per side 928–1,026 (median 995).
- Sync log: migrations 4–5 added the `stopped` status, `progress_done`/`progress_total` (units, e.g. teams or matches) and `notes`. Run #6 stayed `running` because the process was killed after 4 matches; harmless (resume reads progress), but a later cleanup could mark old `running` rows as `stopped`.
- Quota header `x-ratelimit-requests-remaining` jumps around (non-monotonic); the reserve check can stop at 9 instead of 10. Harmless.

### Decisions made
- Use the existing repo; do not create a new one or rename anything.
- Security files are built first, before any API integration.
- `git pull --ff-only` is the standard sync method.
- Credentials via Git Credential Manager (browser login); no tokens in chat.
- `gh` is optional and deferred.
- **Next.js App Router** chosen over Pages Router (user decision, 2026-12-23).
- Analytics/rating maths lives in `src/lib/analytics/` as pure functions, never in components.
- Phase 3: API-Football free plan, Premier League, season 2024/25 (user decision 2026-12-25).
- Phase 2: dashboard leads with a league overview; visual direction "matchday broadcast" (dark, one floodlight-yellow accent). Sample data is a fictional league, never real clubs with invented stats. Goals-per-90 ranking requires 450+ minutes.
- Phase 4 syncs (user decisions, 2026-12-29): mark progress only **after** saving ("at least once" + idempotent upserts); sync team by team when the page limit blocked the league query; then **per-match stats** instead of season stats, because season totals didn't reconcile. No result column on `matches` (derived from goals); season totals are **calculated** (a view), never stored.
- No self-references in replies, PR descriptions, commit bodies or docs unless teaching (user preference, 2026-12-29). The Co-Authored-By trailer stays (CLAUDE.md rule).

### Open questions / bugs
- No bugs. (Competition question resolved: Premier League 2024.)
- What to do with `player_season_stats` once match data is complete (drop it, or keep for comparison)? User's call.
- Before a live season: `resumeFrom` restarts when the total changes, and the match total grows as matches finish. Needs a different progress unit (e.g. "last synced kickoff") before syncing a current season.
- Housekeeping: local merged branches `feature/database` and `feature/sync-log` can be deleted (ask first). `guards.ts` / `readers.ts` could move out of the `apiFootball` folder.
- The README's original two lines were preserved and expanded.

## Milestones
- [x] Inspect environment, repo, remote, history
- [x] Confirm no env files tracked
- [x] Write handoff docs 
- [x] Phase 1: `.gitignore`, `.env.example`, secret-protection verification 
- [x] Phase 1: architecture and structure explained (App Router chosen)
- [x] Phase 1: Next.js + TypeScript + Tailwind scaffold 
- [x] Phase 1: Vitest + first test (per90)
- [x] Phase 1: first PR merged into main (PR #1)
- [x] Phase 2: frontend foundation and dashboard (PR #2; more pages come with real data)
- [x] Phase 3: API-Football integration (PR #3)
- [x] Phase 4: database (Supabase/PostgreSQL)
- [x] Phase 5: player profiles
- [x] Phase 6: rating algorithm
- [x] Phase 7: team form
- [x] Phase 8: discovery and comparison
- [ ] Phase 9: testing and deployment (Vercel)
- [ ] Future: transfer valuation, ML (Python)
