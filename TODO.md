# TODO.md

## Session handoff (read this first)
**Last updated:** 2026-12-23, end of Phase 1 (machine 1; clone at `C:\Users\Fourt\Documents\analyball`).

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

### Exact next steps: Phase 2 (frontend foundation and dashboard)
1. New branch, e.g. `feature/dashboard-layout`.
2. Replace the starter `page.tsx` with an Analyball layout: header/nav, dashboard shell, placeholder sections (players, teams, rankings). Use clearly labelled **sample** data only (never invented stats presented as real), kept separate (e.g. `src/data/sample/`).
3. Introduce React components and props (Level 1/2) with a reusable component such as a stat card; give the user a hint-first exercise building one.
4. Consider `impeccable` skill / design guidance for visual design. Accessible and responsive.
5. In parallel or just before Phase 3: research API-Football (free tier limits, coverage, licensing) and pick ONE competition with the user.
6. Optional: install GitHub CLI (`gh`).

### Decisions made
- Use the existing repo; do not create a new one or rename anything.
- Security files are built first, before any API integration.
- `git pull --ff-only` is the standard sync method.
- Credentials via Git Credential Manager (browser login); no tokens in chat.
- `gh` is optional and deferred.
- **Next.js App Router** chosen over Pages Router (user decision, 2026-12-23).
- Analytics/rating maths lives in `src/lib/analytics/` as pure functions, never in components.

### Open questions / bugs
- No bugs. Open question: which single competition to start with (decide after researching API-Football's free-tier coverage, request limits and licensing).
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
- [ ] Phase 2: frontend foundation and dashboard
- [ ] Phase 3: API-Football integration (research first)
- [ ] Phase 4: database (Supabase/PostgreSQL)
- [ ] Phase 5: player profiles
- [ ] Phase 6: rating algorithm
- [ ] Phase 7: team form
- [ ] Phase 8: discovery and comparison
- [ ] Phase 9: testing and deployment (Vercel)
- [ ] Future: transfer valuation, ML (Python)
