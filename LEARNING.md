# LEARNING.md — Engineering journal

This journal tracks the **knowledge I gain**, not every feature we build. The full approach is in CLAUDE.md under "Your role". In short:
- **Level 1, Essential:** understand deeply and be able to do it myself (TypeScript, data structures, APIs and async, SQL and database design, the rating maths, architecture, security, testing and debugging, Git).
- **Level 2, Familiarity:** know what it's for and how to use it (React hooks, Next.js routing, Tailwind, deployment).
- **Level 3, Reference:** look it up when needed (CSS details, boilerplate, library syntax).

---

## Learner profile (Claude: read this to calibrate explanation depth)
_Last updated: 2026-12-23_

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

**Not yet covered:** TypeScript in practice, React components/props, async/await, REST in code, SQL, the rating maths. Testing: introduced and practised once (wrote a per90 test).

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

## Independent practice log
| Date | Task | Outcome |
|---|---|---|
| 2026-12-20 | Committed and pushed the docs myself | Done. Message was "hello", so I'm working on better messages |
| 2026-12-23 | Committed TODO update with a descriptive message | Done well |
| 2026-12-23 | Fixed PowerShell execution policy, ran dev server, edited `page.tsx` heading + Tailwind size | Done |
| 2026-12-23 | Wrote own per90 test (5 in 9 min → 50) | Done; maths correct. Improve: descriptive test names, `toBeCloseTo` after division. Needed help with where tests go in the file and saving. Spotted that per90 is stat-agnostic, which led to learning DRY |

## Areas to improve
- Commit message quality and email privacy (habits).
- Knowing where code belongs (UI vs logic).
