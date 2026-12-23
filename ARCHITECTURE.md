# ARCHITECTURE.md

> **Status: PROPOSAL.** Nothing here is built yet and the user has not approved it. Revise as decisions are made.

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

## Database (Phase 4, draft entities)
competitions, teams, players, matches, player_match_stats, team_match_stats, ingestion_log (timestamps for data updates). Real data and sample data kept clearly separate.

## Open decisions
- Which single competition to start with (depends on API-Football's coverage, request limits and licensing; research before Phase 3).

## Decided
- **App Router** (Next.js 16.5, React 19.3, TypeScript, Tailwind 4, ESLint), `src/` directory, `@/*` import alias for `src/*`.
- Test framework (likely Vitest).
