# LEARNING.md — Engineering journal

This journal tracks the **knowledge I gain**, not every feature we build. The full approach is in CLAUDE.md under "Your role". In short:
- **Level 1, Essential:** understand deeply and be able to do it myself (TypeScript, data structures, APIs and async, SQL and database design, the rating maths, architecture, security, testing and debugging, Git).
- **Level 2, Familiarity:** know what it's for and how to use it (React hooks, Next.js routing, Tailwind, deployment).
- **Level 3, Reference:** look it up when needed (CSS details, boilerplate, library syntax).

---

## Learner profile (Claude: read this to calibrate explanation depth)
_Last updated: 2026-12-30_

**Comfortable with (don't re-explain basics):**
- Git vs GitHub, remotes/`origin`, commits, `status`/`log`/`add`/`commit`/`push`. Committed and pushed independently.
- Feature branch → push with `-u` → pull request → merge → `git switch main` + `git pull --ff-only`. Did the full flow for PR #1 with guidance.
- Commit identity: uses the GitHub noreply email (numbers included).
- Tracked vs ignored files and why `.gitignore` comes before secrets.
- Why API keys stay server-side and never use `NEXT_PUBLIC_`.
- Why the app reads from our own database instead of calling the API on every page view (quota, speed).

**Partly understood (reinforce when it comes up):**
- `!` in `.gitignore` *un-ignores* a file (an exception to ignore rules). First answer was "excludes this line".
- Separation of concerns: logic/maths goes in `src/lib/`, not `components/`. First guess put the rating in `components/`.
- History is permanent: a committed secret is exposed even if the file is deleted later. Understood "pushing makes it public"; committing is already too late.

**Introduced, not yet practised:** TypeScript interfaces/unions, React components/props, array methods (map/filter/reduce/sort).

**Introduced, not yet practised (Phase 3):** REST calls in code, async/await, HTTP status vs API-level errors, runtime validation of external JSON, dependency injection for testing, the adapter/mapper pattern, caching to save quota.

**Introduced, not yet practised (Phase 4):** reading SQL `create table`, primary/composite/foreign keys, check constraints, generated columns, normalisation, upserts, privileges + Row Level Security, least privilege. Made two good schema decisions independently (calculate goal difference; spotted that other columns are derivable too). Wrote first SQL queries with scaffolding (select/where/order by/join); next time try one from a blank editor. Sync log added (multi-column checks, indexes, private tables, wrapping a client to count requests).

**Phase 4 syncs (2026-12-29/30):** makes sound data-design calls when given options: chose "save, then mark progress", team-by-team syncing, per-match stats over season stats, and spotted that a match result column is derivable. Missed once: thought `team_id` belonged in the `player_match_stats` key (it would *allow* a player to play for both teams). Reinforce: a key is the smallest set of columns that makes a row unique, and a key also **enforces** a rule. Ran migrations and multi-day syncs alone. Learned `npm run <script>` (tried running `sync:fixtures` directly).

**Not yet covered:** aggregate SQL (`count`, `sum`, `group by`; exercise set 2026-12-30, pending), views, the rating maths. Testing: introduced and practised once (wrote a per90 test).

**Habits to build:**
- Name tests after the behaviour they check; use `toBeCloseTo` for division results.
- Descriptive commit messages (one commit was "hello"; the next was good).

---

## Concepts

### Git and GitHub (Level 1)
- **Git** (local tool) records snapshots called commits. **GitHub** hosts a copy online. A **remote** is another copy of the repo, and `origin` is the one we cloned from.
- `main` is the stable branch. `origin/main` is my local record of GitHub's `main` as of my last fetch.
- **Tracked** files are in history and get pushed. **Ignored** files never enter history. `.gitignore` doesn't untrack a file that's already committed, so verify with `git ls-files` and `git check-ignore -v <file>`.
- Commit history is effectively permanent on a public repo. Fixing a pushed commit needs a force-push, which we avoid.
- **Feature branches** (`feature/nextjs-scaffold`) keep work off `main` until it's reviewed through a pull request.
- **Pull request:** a request to merge branch → `main`, with a review page (Files changed tab = full diff). Merging creates a **merge commit** joining the histories. `git push -u` creates the remote branch and links it. `git branch -d` deletes a branch safely (refuses if unmerged).

### Secrets and security (Level 1)
- Real keys live only in `.env.local`, one per computer, never synced. `.env.example` holds placeholders and is committed.
- Next.js puts any `NEXT_PUBLIC_` variable into the browser's JavaScript, where anyone can read it. Secrets never get that prefix.
- Server code can read secrets. Client code runs in the visitor's browser and must not hold them.
- Commit author email is public too. Use GitHub's noreply address.

### Architecture (Level 1)
- Browser (React UI) → Next.js server (pages and API routes, secrets) → our database (Supabase/Postgres). A separate sync job fetches from API-Football, validates the data and stores it with timestamps.
- **Separation of concerns:** `components/` shows, `lib/analytics/` calculates (pure functions, easy to test), `lib/providers/` fetches, `lib/db/` stores.
- **Adapter pattern:** the app talks to our own provider interface, and API-Football is one implementation, so the provider can be swapped.
- **Pure function:** the same input always gives the same output, with no side effects such as network or database calls.

### Next.js project basics (Level 2)
- App Router: **folders are URLs** (`src/app/players/page.tsx` → `/players`). `layout.tsx` wraps every page.
- `package.json` lists dependencies, devDependencies and scripts (`npm run dev`/`build`/`lint`). `package-lock.json` pins exact versions so both computers match. `node_modules/` is ignored, so run `npm install` after cloning or pulling.
- A dev server with hot reload rebuilds the page whenever I save. ESLint flags likely mistakes. `@/*` is an import shortcut for `src/*`.

---

### Floating-point error (Level 1)
- Computers store numbers in binary, so many decimals aren't exact: `7/10*90` gives `62.99999999999999`, and `0.1+0.2` isn't `0.3`. Compare results of division with `toBeCloseTo`, not `toBe`. Matters for all rating maths.

### Testing (Level 1)
- A test runs code with known inputs and checks the output (`expect(per90(1, 45)).toBe(2)`). `describe` groups tests, `it` is one case. `toBeCloseTo` is for decimals, because floating-point maths isn't exact.
- Test the **edge cases**, not just the happy path: 0 minutes returns `null`, never a fake `0` or a divide-by-zero.
- Pure functions in `lib/analytics/` are easy to test because they have no database or network.
- `npm test` runs Vitest in watch mode, re-running tests whenever you save.

### Generic functions / DRY (Level 1)
- `per90(total, minutes)` works for any stat because the caller gives the number its meaning (`goalsPer90 = per90(goals, mins)`). One function means one place to fix bugs. Trade-off: TypeScript can't tell goals from assists (both `number`), so use clear variable names.

### Per-90 normalisation (Level 1, statistics)
- `per90 = total / minutes × 90`. It makes players with different playing time comparable. It's the first building block of the rating system.

### Debugging (Level 1)
- Read an error for: what failed, the reason, the category. PowerShell "running scripts is disabled" is a system policy, not our code (fix: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`).
- npm `ERESOLVE` means packages need incompatible versions of a shared dependency. Fix the real mismatch (`@types/node` 20 → 24 to match Node 24) instead of `--force`.
- HTTP basics from the dev server log: `GET /` is a request, and `200` is OK (`404` not found, `500` server error).

### React components and props (Level 1/2)
- A **component** is a function that returns UI (`function StatBlock(props) { return <div>…</div> }`). **Props** are its inputs, typed with an interface (`StatBlockProps`). Same component plus different props gives a different output, like a function call.
- Components here are **Server Components** (the App Router default): they run on the server and send HTML, with no browser JavaScript. Interactive pieces will later need `"use client"`.
- Lists render with `.map()`, and each item needs a stable `key` so React can track it.
- Components only *display*. `page.tsx` gets data, runs `lib/analytics`, and passes results down as props.

### Arrays and data processing (Level 1)
- `map` transforms every item, `filter` keeps some, `reduce` folds a list into one value (totals), and `sort(compare)` orders items (a negative result puts `a` first). Copy with `[...arr]` before sorting to stay pure.
- Tie-breakers chain with `||`: `b.points - a.points || b.goalDifference - a.goalDifference`. A `0` (tie) falls through to the next rule.
- Sample size: a minimum-minutes threshold stops tiny samples giving extreme per-90 rates (the "Lewangoalski problem").
- `Map` gives fast lookup by id (`teamsById.get("nbr")`).

### TypeScript types (Level 1)
- `interface` describes an object's shape. A union type like `"W" | "D" | "L"` allows only those values. `extends` builds on another type. `Partial<T>` makes every field optional (handy for test helpers). `?` marks optional props.

### Calling an external API (Level 1)
- **REST + headers:** we `GET` a URL with query parameters (`/standings?league=39&season=2024`) and prove who we are with the `x-apisports-key` header. The key never goes in the URL.
- **async/await:** network calls take time, so `fetch` returns a Promise; `await` pauses that function until the answer arrives without freezing the whole program.
- **Two layers of failure:** HTTP status (`res.ok`) says whether the server answered normally. API-Football can still answer `200 OK` with an `errors` field (bad key, plan limits), so we check both. Each failure becomes an `ApiFootballError` with a `kind`, so callers can react differently.
- **Dependency injection:** the client receives `apiKey` and `fetchFn` instead of grabbing them itself, so tests pass a fake fetch and never spend quota.
- **Quota and caching:** 100 requests/day on the free plan. `npm run api:standings` saves the response in `.cache/` (git-ignored) and reuses it, so re-running costs 0 requests.

### Validating external data and the adapter pattern (Level 1)
- TypeScript types disappear at runtime, so JSON from outside must be **checked with real code** (`isRecord`, `readNumber`) before we trust it. A missing or wrong field throws a clear error that names the club.
- The **mapper** (`mapStandings`) translates API-Football names (`win`, `goalsDiff`, `all.goals.for`) into our types (`won`, `goalDifference`, `goalsFor`). Only `src/lib/providers/` knows the provider's format, so swapping provider later touches one folder.
- **Consistency checks** catch bad data: W+D+L must equal played, GF−GA must equal GD. Points aren't checked because real leagues sometimes deduct points.
- **Verify assumptions with data, not memory:** the direction of the `form` string was confirmed against Arsenal's real fixtures before we relied on it.
- **When a test fails, decide which side is wrong.** The first form test failed because the *test's* expectation was reversed, not the code.
- **Program to an interface:** `FootballDataProvider` is a promise ("I can give you standings"); API-Football is one implementation. Pages depend on the promise, so the provider can change without touching them. Provider-private details (league id 39) stay inside the implementation.
- **Inheritance for errors:** `class ApiFootballError extends ProviderError`, so `instanceof ProviderError` catches every provider's failures while logs still show which provider failed.
- **Injecting the clock** (`now = () => new Date()`) works like injecting `fetch`: tests pass a fixed time, so timestamps are predictable.

### Database design (Level 1)
- **Why not one flat table:** with nothing saying "this is Arsenal's 2024 row", re-running the sync duplicates every row. And team names copied into every table drift apart when one is fixed.
- **Primary key** = what makes a row unique. It can be several columns together (a **composite** key): standings are unique by `(competition, season, team_id)`.
- **Foreign key** = a column pointing at another table's row (`team_id → teams.id`). Postgres refuses standings for a team that doesn't exist. Storing each fact once and pointing to it is **normalisation**.
- **Our own ids vs the provider's:** `teams.id` is ours; `api_football_id` is just a lookup column. Swapping provider wouldn't change our ids.
- **Only calculate what is ALWAYS true.** `played = W+D+L` and `goal_difference = GF−GA` are **generated columns** (Postgres computes them, nobody can write them). `points` is stored because points deductions break `3W+D`; `position` is stored because tie-breakers need data we don't have.
- **Check constraints** repeat our TypeScript validation inside the database, so bad data is stopped even if a future bug skips the mapper.
- **Upsert** = insert, or update if the key already exists. It makes the sync safe to re-run (verified: two runs, still 20 rows).
- **Migrations:** schema changes live as SQL files in `supabase/migrations/`, so both computers can rebuild the same database. Never edit one that has run; write a new one.

### Database security (Level 1)
- Two Supabase keys: **publishable** (limited by Row Level Security, could go in a browser) and **secret** (bypasses RLS, server only, like the API key). Use the weakest key that can do the job: **least privilege**.
- Two locks: **privileges** (`grant select` only to `anon`) and **RLS policies** (a read policy, no write policy). Either alone blocks writes; both means one mistake doesn't open the database.
- **Prove security, don't assume it:** `npm run db:status` really tries a write with the publishable key and checks it is refused.

### Showing database data on a page (Level 1 flow, Level 2 Next.js details)
- Flow: page → `getLeagueTable` (cached) → `loadStandings` (query) → `fromStandingsSelect` (validate) → `StandingsResult` → components. The page never knows whether data came from the DB or the API: same shape.
- **Caching (Level 2):** `"use cache"` + `cacheLife("hours")` means the query runs at most about once an hour, not once per visitor.
- **Return failures, don't throw them,** when a boundary would lose the error (here: `use cache`). `{ ok: false, reason }` lets the page choose the sample fallback on purpose.
- **Fallbacks need testing too:** we built once with a broken database URL to prove the page shows the labelled sample league instead of crashing.
- **Ids are labels, not meaning:** `team_id` happened to equal `position` only because teams were first saved in table order.

### Logging background jobs (Level 1)
- A sync runs with nobody watching, so it writes its own record: a `sync_runs` row is inserted as `running` **before** the work, then marked `succeeded` or `failed`. A row stuck on `running` means the process was killed mid-way.
- **Constraints across columns:** `check ((status = 'running') = (finished_at is null))` compares two true/false values. "Running" and "no finish time" must always go together, so a finished run without a finish time (or a running one with one) can't be saved.
- **Private by default:** RLS on with no policies means the publishable key sees nothing. Operational data isn't for visitors.
- **Index:** like a book's index. `started_at desc` lets Postgres find the newest runs without scanning every row.
- **Wrapping a dependency:** `withRequestCounter` wraps the API client and counts calls without changing the provider. It counts *before* each call, so failed requests (which still cost quota) are counted.

### Resumable, quota-limited syncs (Level 1)
- **The problem:** 380 requests, but only 100 a day and 10 a minute. The job must stop and continue over several days without losing or repeating work.
- **Units in a fixed order:** progress is "N matches done", so match N must be the same match every run. Sort by something that never changes (kickoff, then the provider's id to break ties), never by something that changes (league position).
- **Order of operations matters:** save the unit's rows *first*, then record "N done". If it crashes in between, the unit is fetched again. That's "at least once", made harmless by **idempotent upserts** (saving twice updates the same rows). The opposite order could skip a unit forever. Seen for real: run #6 was killed after 4 matches, and run #7 continued at match 5 with nothing lost.
- **Pacing and a reserve:** wait ≥ 7 s between requests (under 10/min), and stop while 10 of the day's requests are left for other jobs.
- **Don't fully trust what the API says about itself:** the "requests left" header jumps up and down, so it is used only as a rough guide.

### Data quality and reconciliation (Level 1)
- **Check new data against totals you already trust.** A team's minutes across a season must be about 38 × 990; players' goals in a match must equal the score (minus own goals, so never more).
- The provider's season stats **failed** this (Man United at 77% of their minutes; players copied to a second club). Per-match stats **passed** (190/196 team sides exact; the 6 gaps are own goals). That's why we switched, and why the decision was based on evidence, not guesswork.
- **Store, don't calculate, only what can't be derived.** Results come from goals; season totals will come from summing matches (a view), so they can never disagree with the matches.
- **Validate meaning, not just type:** `passes.accuracy` is a number in both endpoints, but in season stats its meaning was unclear (excluded), while per match it's a count of completed passes (kept, with a check that it's ≤ passes).

## Independent practice log
| Date | Task | Outcome |
|---|---|---|
| 2026-12-20 | Committed and pushed the docs myself | Done. Message was "hello", so I'm working on better messages |
| 2026-12-23 | Committed TODO update with a descriptive message | Done well |
| 2026-12-23 | Fixed PowerShell execution policy, ran dev server, edited `page.tsx` heading + Tailwind size | Done |
| 2026-12-23 | Added GF/GA columns to StandingsTable, hidden on phones | Done after 3 rounds: forgot headers at first, then fixed a typo by editing the type instead of the usage, then didn't save. Ended correct; good debugging practice |
| 2026-12-23 | Wrote own per90 test (5 in 9 min → 50) | Done; maths correct. Improve: descriptive test names, `toBeCloseTo` after division. Needed help with where tests go in the file and saving. Spotted that per90 is stat-agnostic, which led to learning DRY |
| 2026-12-26 | Schema decision: store or calculate goal difference? | Chose calculate ("it's just GF minus GA"), correct reasoning (one source of truth). Then noticed other columns are derivable too, which led to `played` becoming generated and the "points deductions" exception |
| 2026-12-26 | Created the Supabase project, put keys in `.env.local`, ran the first migration in the SQL Editor | Done; all security checks passed |
| 2026-12-26 | First SQL queries in the SQL Editor: `select`, `where`, `order by` (+ `desc`), then a `join` of standings → teams | Done. Started with "no clue" and worried about breaking things (learned `select` is read-only). Needed the join explained with the two tables side by side, then filled in the goal_difference column from the migration |
| 2026-12-29 | Design: how should a sync resume after stopping? | First idea was storing the page in the browser's cache (a sync runs on the computer, not in a browser). Then chose "save first, then mark progress" correctly |
| 2026-12-29 | Design: league query blocked at page 4; then season data didn't reconcile | Chose team by team, then per-match stats. Both good calls |
| 2026-12-29 | Design: `matches` and `player_match_stats` tables | No result column (derivable): correct. Season totals calculated: correct. `team_id` in the key: incorrect, see learner profile |
| 2026-12-29/30 | Ran migrations 3–6 and the syncs on my own, including a multi-day resumable sync | Done |

### Reading TypeScript errors (Level 1)
- `file(line,col): error TS2551: Property 'goalFor' does not exist... Did you mean 'goalsFor'?` Read the location, the problem and the suggestion.
- When a property "doesn't exist", decide **which side is wrong**: the code using it or the type defining it. Editing the type to silence the error just moves it (`standings.ts` then failed because the type promised fields nothing creates).
- `interface B extends A` means B silently includes all of A's fields. `...record` (spread) copies every field into a new object. Ctrl+click jumps to a definition.

### Responsive tables (Level 2)
- Tailwind is mobile-first: `hidden sm:table-cell` means hidden on phones, shown from 640px. Header `<th>` and body `<td>` must hide together or the columns misalign. Test with DevTools device mode (F12 → Ctrl+Shift+M).

## Areas to improve
- **Save files before testing** (happened twice). Turn on VS Code File → Auto Save.
- Fix the *usage* when a property name is wrong; don't change the type to match a typo.
- Commit message quality and email privacy (habits).
- Knowing where code belongs (UI vs logic).
