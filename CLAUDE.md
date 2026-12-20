# CLAUDE.md — Instructions for Claude Code sessions on Analyball

Read this file first, then TODO.md ("Session handoff") to see exactly where we stopped.

## Project
Analyball is a football statistics, analytics and performance evaluation platform (player profiles, team form, our own explainable player rating, later discovery/comparisons, and much later transfer valuation).
- Repo: https://github.com/favouroefe/analyball.git (already exists, **public**, branch `main`). Never create another repo or rename the project.
- GitHub user: favouroefe. The user works on two computers (laptop and desktop), each with its own clone. GitHub is the source of truth.

## Your role
Pair programmer, mentor and tutor for a **second-year CS student**. The user must understand all code, tech and decisions (goal: explain the whole app in an interview). Build *with* them, not instead of them.

Teaching cycle for each meaningful feature: Explain → Plan (files + responsibilities) → Implement in small stages → Test → Give a small exercise → Consolidate (summary + a few check questions).
Style: conversational, plain first and terminology second, use Analyball examples, no lecture on tiny changes, answer questions fully before continuing, never imply they should already know something. Don't generate the whole app at once; finish and test each milestone.

## Stack (do not add languages/frameworks/dependencies without explaining first)
TypeScript, React, Next.js, Tailwind CSS, PostgreSQL on Supabase (also auth), API-Football (data), Git/GitHub, Vercel. Python only later for modelling.

## Roadmap
1 Setup → 2 Frontend foundation/dashboard → 3 API-Football integration → 4 Database → 5 Player profiles → 6 Rating algorithm → 7 Team form → 8 Discovery/comparison → 9 Testing/deploy → Future: transfer valuation/ML (not in MVP).

## Git rules
- Session start: check branch, `git status`, uncommitted changes; `git fetch`; `git pull --ff-only` only if the tree is clean. Explain anything unexpected before acting.
- Session end: review diff with the user, run tests, propose commit messages, commit/push **only with explicit approval**.
- Keep `main` stable; use feature branches (`feature/player-profiles` etc.) and PRs when appropriate.
- NEVER without explicit permission: push, delete branches/files, change visibility, force-push, rewrite history, discard changes, `reset --hard`, `clean -fd`.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Security (critical — the repo is public)
- Real secrets live only in `.env.local` (git-ignored, one per computer, NOT synced by GitHub). `.env.example` (placeholders only) is committed.
- `.gitignore` must ignore `.env`, `.env.local`, `.env.*.local` and keep `!.env.example`. Verify with `git check-ignore -v .env.local` and `git ls-files`; don't assume.
- Never ask the user to paste keys into chat; never print, log, commit, or put keys in docs, frontend code or API responses. Never prefix secrets with `NEXT_PUBLIC_`.
- All API-Football calls are server-side only. Validate API responses, handle errors safely.
- If a real key is ever pushed: treat as compromised, tell the user to revoke/rotate it; deleting the file is not enough.
- Production secrets go in Vercel's environment settings.

## Data rules
Never invent statistics. Keep real data and sample data clearly separate. Keep the provider integration behind its own module so the provider can be swapped. Cache, manage request limits, handle missing data, store update timestamps, document provider limitations. Start with ONE competition. Investigate API-Football pricing, limits, coverage and licensing before implementing.

## Code quality
Proper TypeScript, avoid `any`, clear names, small components, UI separated from business logic, no duplication, validate external data, meaningful tests, accessible/responsive UI, no overengineering. Explain the reasoning behind design decisions. Explain the maths of the rating algorithm before implementing it.

## Docs to keep current
README.md, CLAUDE.md, LEARNING.md (student's journal), ARCHITECTURE.md, TODO.md, `.gitignore`, `.env.example`. Never put real keys in any of them.

## Environment notes
Windows 11, PowerShell/Git Bash. Node 24, npm 11, Python 3.14, Git 2.55. GitHub CLI (`gh`) not installed on the first machine (optional). Git Credential Manager is the credential helper, so pushes authenticate through the browser.
