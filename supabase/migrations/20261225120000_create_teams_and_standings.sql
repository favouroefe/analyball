-- Analyball migration 1: teams and league standings.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Never edit a migration after it has run; write a new one instead.

-- ── Teams: each club stored once ────────────────────────────────────────────
create table public.teams (
  id              bigint generated always as identity primary key,  -- our own id
  api_football_id integer not null unique,                          -- the provider's id, for lookups
  name            text    not null check (name <> ''),
  created_at      timestamptz not null default now()
);

-- ── Standings: one row per team, per competition, per season ────────────────
create table public.standings (
  competition     text    not null check (competition in ('premier-league')),
  season          integer not null check (season between 1990 and 2100),  -- start year: 2024 = 2024/25
  team_id         bigint  not null references public.teams (id),

  -- Stored: these come from the provider and can't be worked out from other columns.
  position        integer not null check (position >= 1),  -- tie-breakers need data we don't store
  won             integer not null check (won >= 0),
  drawn           integer not null check (drawn >= 0),
  lost            integer not null check (lost >= 0),
  goals_for       integer not null check (goals_for >= 0),
  goals_against   integer not null check (goals_against >= 0),
  points          integer not null,  -- NOT 3*won + drawn: points deductions exist, and can go below zero
  form            text    not null default '' check (form ~ '^[WDL]{0,5}$'),  -- oldest first, e.g. 'DLDWW'

  -- Generated: the database calculates these, so they can never disagree with the columns above.
  played          integer generated always as (won + drawn + lost) stored,
  goal_difference integer generated always as (goals_for - goals_against) stored,

  updated_at      timestamptz not null default now(),

  primary key (competition, season, team_id)
);

-- ── Security: two locks ─────────────────────────────────────────────────────
-- Lock 1, privileges: what each role may attempt at all.
--   anon = requests with the publishable key; authenticated = signed-in users (later);
--   service_role = requests with the secret key (our server-side sync).
revoke all on public.teams, public.standings from anon, authenticated;
grant select on public.teams, public.standings to anon, authenticated;
grant select, insert, update, delete on public.teams, public.standings to service_role;

-- Lock 2, Row Level Security: which rows a request may see or change.
-- With RLS on and only a SELECT policy, the publishable key can read but never write.
-- The secret key bypasses RLS, which is why it must stay on the server.
alter table public.teams     enable row level security;
alter table public.standings enable row level security;

create policy "Anyone can read teams"
  on public.teams for select to anon, authenticated using (true);

create policy "Anyone can read standings"
  on public.standings for select to anon, authenticated using (true);
