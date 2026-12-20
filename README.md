# Analyball

Football analysis platform: statistics, analytics and performance evaluation.

> **Status:** early setup (Phase 1). No application code yet. See [TODO.md](TODO.md).

## Goals
- Player profiles with performance trends
- Team performance and an explainable form score
- Our own position-aware, explainable player rating
- Player comparison and discovery
- Later: transfer value estimation (not in the MVP)

## Planned stack
TypeScript, React, Next.js, Tailwind CSS, PostgreSQL (Supabase), API-Football, Vercel. Details in [ARCHITECTURE.md](ARCHITECTURE.md).

## Setup (for a new developer or a new computer)
1. Clone: `git clone https://github.com/favouroefe/analyball.git`
2. *(Once the app exists)* `npm install`
3. Copy `.env.example` to `.env.local` and fill in your **own** values. Never commit `.env.local`, and never share keys in chat, issues or screenshots.
4. `npm run dev`

You need your own API-Football key; nobody else's credentials are required or shared.

## Documentation
- [CLAUDE.md](CLAUDE.md): conventions and rules for AI-assisted sessions
- [ARCHITECTURE.md](ARCHITECTURE.md): design (proposal)
- [TODO.md](TODO.md): progress and next steps
- [LEARNING.md](LEARNING.md): learning journal
