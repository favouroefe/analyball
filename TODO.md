# TODO.md

## Session handoff (read this first)
**Last updated:** 2026-12-20, Session 1 (machine 1; clone at `C:\Users\Fourt\Documents\analyball`).

### State
- Phase 1 (environment and project setup), **step A–C done, D onward not started**.
- Docs and security files were committed and pushed by the user as `838290d` (message "hello"). `main` == `origin/main`. Before that, only `35df9ca Initial commit` existed.
- **Privacy note:** commit `838290d` exposes the user's personal Gmail as author email (public repo). User was advised to set `git config user.email` to their GitHub noreply address on both computers. Not yet confirmed done. Do NOT force-push to fix it without a full discussion.
- `.gitignore` and `.env.example` now exist  and secret protection was verified with `git check-ignore -v .env.local` (ignored by `.gitignore` line 15) and `.env.example` (un-ignored by the `!` rule). An empty `.env.local` exists on machine 1 only (ignored, not synced). No env files are tracked.
- No application code and no dependencies yet. No API keys exist or have been requested.

### Exact next steps
1. Confirm the user set the noreply email, and use descriptive commit messages (the last one was "hello").
2. ~~Security setup~~ **DONE** (see State). Remaining: on the other computer, clone, then create its own `.env.local` and re-run `git check-ignore -v .env.local`. Add Supabase placeholders to `.env.example` at Phase 4.
3. Present the architecture and folder structure for approval (see ARCHITECTURE.md, which is a *proposal*).
4. Set up `.env.local` on the laptop and the desktop independently (user types the key in their editor; never in chat).
5. Scaffold Next.js + TypeScript + Tailwind (Phase 1 setup, then Phase 2 dashboard). Explain each tool before adding it.
6. Optional: install GitHub CLI (`gh`) before the first pull request.

### Decisions made
- Use the existing repo; do not create a new one or rename anything.
- Security files are built first, before any API integration.
- `git pull --ff-only` is the standard sync method.
- Credentials via Git Credential Manager (browser login); no tokens in chat.
- `gh` is optional and deferred.

### Open questions / bugs
- No bugs. Open question: which single competition to start with (decide after researching API-Football's free-tier coverage, request limits and licensing).
- The README's original two lines were preserved and expanded.

## Milestones
- [x] Inspect environment, repo, remote, history
- [x] Confirm no env files tracked
- [x] Write handoff docs 
- [x] Phase 1: `.gitignore`, `.env.example`, secret-protection verification 
- [ ] Phase 1: architecture and structure approved
- [ ] Phase 1: Next.js + TypeScript + Tailwind scaffold
- [ ] Phase 2: frontend foundation and dashboard
- [ ] Phase 3: API-Football integration (research first)
- [ ] Phase 4: database (Supabase/PostgreSQL)
- [ ] Phase 5: player profiles
- [ ] Phase 6: rating algorithm
- [ ] Phase 7: team form
- [ ] Phase 8: discovery and comparison
- [ ] Phase 9: testing and deployment (Vercel)
- [ ] Future: transfer valuation, ML (Python)
