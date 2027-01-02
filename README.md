# Analyball

Football analytics for the 2024/25 Premier League, with its own explainable player rating.

**Live:** https://analyball.vercel.app

![A player page: headline numbers, the Analyball rating and impact scores, and the rating breakdown](docs/screenshots/player.png)

## What it does
- **Player rating (0–100).** Every player is compared only with players in the same position (450+ minutes), using percentiles of per-90 and success-rate stats grouped into scoring, creating, passing, defending and goalkeeping. Categories are weighted by position. Players with few minutes are pulled towards 50, so a small sample can't top the table. Every score shows its breakdown.
- **Impact score (0–100).** Team points and goal difference per match with the player on the pitch versus without, compared across all positions.
- **Team form.** A form table (points in the last 6 matches), plus each club's rolling points-per-match chart, home/away split, top-rated players and results.
- **Discovery and comparison.** Filter players by name, position, club and minutes, sort by any score, and compare two players side by side.

| Rankings | Team form | Compare |
|---|---|---|
| ![Top players by position](docs/screenshots/rankings.png) | ![A club's season form chart](docs/screenshots/team.png) | ![Two players side by side](docs/screenshots/compare.png) |

## How it works
```
API-Football ──(sync scripts, run locally)──▶ PostgreSQL (Supabase) ──▶ Next.js pages (Vercel)
```
- **Data pipeline.** The free API plan allows 100 requests a day; a full season needs about 420. The sync scripts pace their requests, stop with a reserve left, log every run, and resume where they stopped, so the backfill runs over several days. Saves are idempotent upserts, so re-running is always safe.
- **Data quality.** Per-match stats are reconciled against trusted totals (player goals vs the final score, about 990 minutes per team). This exposed provider quirks that are now handled: goals and assists sent as null instead of 0, and some wide forwards listed as midfielders in match line-ups.
- **Calculated, not stored.** Season totals come from a database view over the per-match rows; ratings, impact and form are pure TypeScript functions with unit tests.
- **Security.** The repo is public, so every key stays server-side. The database uses Row Level Security; the live site only has a read-only key, and the keys that can write data never leave a developer's computer.

More detail in [ARCHITECTURE.md](ARCHITECTURE.md).

## Stack
TypeScript, React, Next.js (App Router), Tailwind CSS, PostgreSQL on Supabase, Vitest, Vercel. Data from [API-Football](https://www.api-football.com).

## Run it locally
1. `git clone https://github.com/favouroefe/analyball.git` and `npm install`
2. Copy `.env.example` to `.env.local` and fill in your **own** values. Never commit `.env.local`, and never share keys in chat, issues or screenshots.
3. Run the migrations in `supabase/migrations/` in order (Supabase SQL Editor).
4. Sync data: `npm run sync:standings`, `npm run sync:fixtures`, then `npm run sync:matches` (once a day until it reports all matches done).
5. `npm run dev`

Checks: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`. Without a database the overview page shows a clearly labelled fictional sample league.

## Deployment (Vercel)
The site is deployed on Vercel from `main`. It only **reads** the database, so Vercel needs just two environment variables (Project Settings > Environment Variables):
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY` (read-only, limited by Row Level Security)

Do **not** add `FOOTBALL_API_KEY` or `SUPABASE_SECRET_KEY` to Vercel: syncing runs only from a developer computer (`npm run sync:*`).

## Data and terms
Data comes from API-Football and is used for a free, non-commercial project, with no logos or photos, a data credit and a not-affiliated notice in the footer. Statistics may contain provider errors. Analyball is not affiliated with the Premier League or any club.

## Roadmap
Done: setup, dashboard, API integration, database and syncs, player profiles, rating and impact, team form, discovery and comparison, deployment.
Next: player trend charts, rating tuning once the full season is in, more competitions. Later: transfer value estimation.

## Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md): design and data flow
- [TODO.md](TODO.md): progress and next steps
- [LEARNING.md](LEARNING.md): learning journal
- [CLAUDE.md](CLAUDE.md): conventions for AI-assisted sessions
